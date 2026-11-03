import { getMenuItem } from '../models/menuModel';
import { createPaymentIntent } from '../models/paymentIntentModel';
import { MenuItemNotFoundError, MenuItemUnavailableError } from './cartService';
import { getRazorpayKeyId, getRazorpayKeySecret } from '../config/env';

jest.mock('../models/menuModel', () => ({ getMenuItem: jest.fn() }));
jest.mock('../models/paymentIntentModel', () => ({
  createPaymentIntent: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../config/env', () => ({
  getRazorpayKeyId: jest.fn(),
  getRazorpayKeySecret: jest.fn(),
}));

import {
  CheckoutValidationError,
  PaymentProviderError,
  createCheckoutSession,
} from './paymentsService';

const mockGetMenuItem = jest.mocked(getMenuItem);
const mockCreatePaymentIntent = jest.mocked(createPaymentIntent);
const mockGetKeyId = jest.mocked(getRazorpayKeyId);
const mockGetKeySecret = jest.mocked(getRazorpayKeySecret);

const SESSION_ITEMS = [
  { itemId: 'egg-veggie-plate', quantity: 1 },
  { itemId: 'egg-veggie-plate', quantity: 1 },
];

function mockFetch(
  implementation: () => Promise<{ ok: boolean; json: () => Promise<unknown> }>,
): jest.Mock {
  const fetchMock = jest.fn(implementation);
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

describe('paymentsService.createCheckoutSession', () => {
  beforeEach(() => {
    mockGetMenuItem.mockReset();
    mockCreatePaymentIntent.mockReset();
    mockGetKeyId.mockReset();
    mockGetKeySecret.mockReset();
  });

  it('merges duplicate items and recomputes the amount from authoritative menu prices', async () => {
    mockGetMenuItem.mockImplementation(async (itemId) =>
      itemId === 'egg-veggie-plate'
        ? {
            id: itemId,
            name: 'Egg & Veggie Plate',
            price: 10.49,
            available: true,
            minQuantity: null,
            categoryId: 'lunch',
          }
        : null,
    );
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetKeySecret.mockReturnValue('secret');
    const fetchMock = mockFetch(async () => ({
      ok: true,
      json: async () => ({ id: 'order_RB58MiP5SPFYyM' }),
    }));

    const session = await createCheckoutSession('user-1', SESSION_ITEMS);

    expect(session).toStrictEqual({
      razorpayOrderId: 'order_RB58MiP5SPFYyM',
      keyId: 'rzp_test_key1234',
      amountPaise: 2098,
      currency: 'INR',
      displayTotal: '₹20.98',
    });
    expect(mockGetMenuItem).toHaveBeenCalledTimes(1);
    expect(mockGetMenuItem).toHaveBeenCalledWith('egg-veggie-plate');

    // The charged items are snapshotted onto a server-side payment intent so
    // order confirmation always builds exactly what the customer is paying for
    // (never a mutable client cart).
    expect(mockCreatePaymentIntent).toHaveBeenCalledTimes(1);
    expect(mockCreatePaymentIntent).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: 'user-1',
        razorpayOrderId: 'order_RB58MiP5SPFYyM',
        items: [
          {
            itemId: 'egg-veggie-plate',
            name: 'Egg & Veggie Plate',
            unitPriceRupees: 10.49,
            quantity: 2,
          },
        ],
        amountPaise: 2098,
        currency: 'INR',
        status: 'pending',
      }),
    );

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      { method: string; headers: Record<string, string>; body: string },
    ];
    expect(url).toBe('https://api.razorpay.com/v1/orders');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toMatch(/^Basic /);
    expect(JSON.parse(init.body)).toEqual(
      expect.objectContaining({ amount: 2098, currency: 'INR' }),
    );
  });

  it('rejects a provider payload whose order id is not a string', async () => {
    mockGetMenuItem.mockResolvedValue({
      id: 'egg-veggie-plate',
      name: 'Egg & Veggie Plate',
      price: 10.49,
      available: true,
      minQuantity: null,
      categoryId: 'lunch',
    });
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetKeySecret.mockReturnValue('secret');
    mockFetch(async () => ({ ok: true, json: async () => ({ id: 123 }) }));

    await expect(
      createCheckoutSession('user-1', SESSION_ITEMS),
    ).rejects.toBeInstanceOf(PaymentProviderError);
    expect(mockCreatePaymentIntent).not.toHaveBeenCalled();
  });

  it('rejects with NOT_FOUND-class error when an item is not on the menu', async () => {
    mockGetMenuItem.mockResolvedValue(null);

    await expect(
      createCheckoutSession('user-1', [{ itemId: 'ghost-item', quantity: 1 }]),
    ).rejects.toBeInstanceOf(MenuItemNotFoundError);
  });

  it('rejects with CONFLICT-class error when an item is unavailable', async () => {
    mockGetMenuItem.mockResolvedValue({
      id: 'lunch-egg-biryani',
      name: 'Egg Biryani',
      price: 80,
      available: false,
      minQuantity: null,
      categoryId: 'lunch',
    });

    await expect(
      createCheckoutSession('user-1', [
        { itemId: 'lunch-egg-biryani', quantity: 1 },
      ]),
    ).rejects.toBeInstanceOf(MenuItemUnavailableError);
  });

  it('maps provider rejections to an INTERNAL-class error', async () => {
    mockGetMenuItem.mockResolvedValue({
      id: 'egg-veggie-plate',
      name: 'Egg & Veggie Plate',
      price: 10.49,
      available: true,
      minQuantity: null,
      categoryId: 'lunch',
    });
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetKeySecret.mockReturnValue('secret');
    mockFetch(async () => ({ ok: false, json: async () => ({}) }));

    await expect(
      createCheckoutSession('user-1', SESSION_ITEMS),
    ).rejects.toBeInstanceOf(PaymentProviderError);
  });

  it('maps provider network failures to an INTERNAL-class error', async () => {
    mockGetMenuItem.mockResolvedValue({
      id: 'egg-veggie-plate',
      name: 'Egg & Veggie Plate',
      price: 10.49,
      available: true,
      minQuantity: null,
      categoryId: 'lunch',
    });
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetKeySecret.mockReturnValue('secret');
    mockFetch(async () => {
      throw new Error('socket hang up');
    });

    await expect(
      createCheckoutSession('user-1', SESSION_ITEMS),
    ).rejects.toBeInstanceOf(PaymentProviderError);
  });

  it('maps missing Razorpay credentials to an INTERNAL-class error without calling the provider', async () => {
    mockGetMenuItem.mockResolvedValue({
      id: 'egg-veggie-plate',
      name: 'Egg & Veggie Plate',
      price: 10.49,
      available: true,
      minQuantity: null,
      categoryId: 'lunch',
    });
    mockGetKeyId.mockImplementation(() => {
      throw new Error('Missing required environment variable RAZORPAY_KEY_ID.');
    });
    const fetchMock = mockFetch(async () => ({
      ok: true,
      json: async () => ({}),
    }));

    await expect(
      createCheckoutSession('user-1', SESSION_ITEMS),
    ).rejects.toBeInstanceOf(PaymentProviderError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['items missing', undefined],
    ['items not an array', { itemId: 'x', quantity: 1 }],
    ['items empty', []],
    ['itemId blank', [{ itemId: '   ', quantity: 1 }]],
    ['itemId wrong type', [{ itemId: 7, quantity: 1 }]],
    ['quantity zero', [{ itemId: 'egg-veggie-plate', quantity: 0 }]],
    ['quantity negative', [{ itemId: 'egg-veggie-plate', quantity: -2 }]],
    ['quantity fractional', [{ itemId: 'egg-veggie-plate', quantity: 1.5 }]],
    ['quantity wrong type', [{ itemId: 'egg-veggie-plate', quantity: '2' }]],
  ])(
    'rejects invalid payloads (%s) with a VALIDATION-class error',
    async (_label, items) => {
      await expect(
        createCheckoutSession('user-1', items as never),
      ).rejects.toBeInstanceOf(CheckoutValidationError);
    },
  );
});

describe('paymentsService.createCheckoutSession cooking requests', () => {
  beforeEach(() => {
    mockGetMenuItem.mockReset();
    mockCreatePaymentIntent.mockReset();
    mockGetKeyId.mockReset();
    mockGetKeySecret.mockReset();
    mockGetMenuItem.mockImplementation(async (itemId) =>
      itemId === 'drinks-lassi'
        ? {
            id: itemId,
            name: 'Lassi',
            price: 30,
            available: true,
            minQuantity: null,
            categoryId: 'drinks',
          }
        : null,
    );
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetKeySecret.mockReturnValue('secret');
    mockFetch(async () => ({
      ok: true,
      json: async () => ({ id: 'order_RB58MiP5SPFYyM' }),
    }));
  });

  function storedIntent() {
    if (mockCreatePaymentIntent.mock.calls.length !== 1) {
      throw new Error('expected exactly one payment intent');
    }
    return mockCreatePaymentIntent.mock.calls[0]![0];
  }

  it('stores a trimmed cooking request on the order-level intent', async () => {
    await createCheckoutSession(
      'user-1',
      [{ itemId: 'drinks-lassi', quantity: 2 }],
      '  less sweet, no ice  ',
    );

    expect(storedIntent()).toMatchObject({
      cookingRequest: 'less sweet, no ice',
      amountPaise: 6000,
    });
    expect(storedIntent().items).toEqual([
      {
        itemId: 'drinks-lassi',
        name: 'Lassi',
        unitPriceRupees: 30,
        quantity: 2,
      },
    ]);
  });

  it('applies one request across every line of the order', async () => {
    mockGetMenuItem.mockImplementation(async (itemId) => ({
      id: itemId,
      name: itemId === 'drinks-lassi' ? 'Lassi' : 'Vada Pav',
      price: 30,
      available: true,
      minQuantity: null,
      categoryId: 'drinks',
    }));

    await createCheckoutSession(
      'user-1',
      [
        { itemId: 'drinks-lassi', quantity: 1 },
        { itemId: 'breakfast-vada-pav', quantity: 1 },
      ],
      'less sweet',
    );

    expect(storedIntent().cookingRequest).toBe('less sweet');
    expect(storedIntent().items).toHaveLength(2);
    for (const item of storedIntent().items) {
      expect(item).not.toHaveProperty('cookingRequest');
    }
  });

  it('omits the cookingRequest key entirely when none is sent', async () => {
    await createCheckoutSession('user-1', [
      { itemId: 'drinks-lassi', quantity: 1 },
    ]);

    expect(storedIntent()).not.toHaveProperty('cookingRequest');
    expect(storedIntent().amountPaise).toBe(3000);
  });

  it('drops a whitespace-only request so it is treated as absent', async () => {
    await createCheckoutSession(
      'user-1',
      [{ itemId: 'drinks-lassi', quantity: 1 }],
      '  \n  ',
    );

    expect(storedIntent()).not.toHaveProperty('cookingRequest');
  });

  it('accepts a request of exactly 200 characters', async () => {
    await createCheckoutSession(
      'user-1',
      [{ itemId: 'drinks-lassi', quantity: 1 }],
      'x'.repeat(200),
    );

    expect(storedIntent().cookingRequest).toBe('x'.repeat(200));
  });

  it('rejects a request longer than 200 characters', async () => {
    await expect(
      createCheckoutSession(
        'user-1',
        [{ itemId: 'drinks-lassi', quantity: 1 }],
        'x'.repeat(201),
      ),
    ).rejects.toBeInstanceOf(CheckoutValidationError);
    expect(mockCreatePaymentIntent).not.toHaveBeenCalled();
  });

  it('rejects a non-string cookingRequest', async () => {
    await expect(
      createCheckoutSession(
        'user-1',
        [{ itemId: 'drinks-lassi', quantity: 1 }],
        123 as never,
      ),
    ).rejects.toBeInstanceOf(CheckoutValidationError);
    expect(mockCreatePaymentIntent).not.toHaveBeenCalled();
  });

  it('merges duplicate items without any per-item request conflict', async () => {
    await createCheckoutSession(
      'user-1',
      [
        { itemId: 'drinks-lassi', quantity: 1 },
        { itemId: 'drinks-lassi', quantity: 2 },
      ],
      'less sweet',
    );

    expect(storedIntent().items).toEqual([
      {
        itemId: 'drinks-lassi',
        name: 'Lassi',
        unitPriceRupees: 30,
        quantity: 3,
      },
    ]);
    expect(storedIntent().cookingRequest).toBe('less sweet');
    expect(storedIntent().amountPaise).toBe(9000);
  });
});

describe('paymentsService.createCheckoutSession email prefill', () => {
  beforeEach(() => {
    mockGetMenuItem.mockReset();
    mockCreatePaymentIntent.mockReset();
    mockGetKeyId.mockReset();
    mockGetKeySecret.mockReset();
    mockGetMenuItem.mockResolvedValue({
      id: 'drinks-lassi',
      name: 'Lassi',
      price: 30,
      available: true,
      minQuantity: null,
      categoryId: 'drinks',
    });
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetKeySecret.mockReturnValue('secret');
    mockFetch(async () => ({
      ok: true,
      json: async () => ({ id: 'order_RB58MiP5SPFYyM' }),
    }));
  });

  it('returns a trimmed email as checkout prefill', async () => {
    const session = await createCheckoutSession(
      'user-1',
      [{ itemId: 'drinks-lassi', quantity: 1 }],
      undefined,
      '  customer@example.com  ',
    );

    expect(session.prefill).toEqual({ email: 'customer@example.com' });
  });

  it('omits prefill when the email is blank or missing', async () => {
    const blank = await createCheckoutSession(
      'user-1',
      [{ itemId: 'drinks-lassi', quantity: 1 }],
      undefined,
      '   ',
    );
    const missing = await createCheckoutSession('user-1', [
      { itemId: 'drinks-lassi', quantity: 1 },
    ]);

    expect(blank).not.toHaveProperty('prefill');
    expect(missing).not.toHaveProperty('prefill');
  });

  it('omits prefill when the email is not a usable address', async () => {
    const session = await createCheckoutSession(
      'user-1',
      [{ itemId: 'drinks-lassi', quantity: 1 }],
      undefined,
      'not-an-email',
    );

    expect(session).not.toHaveProperty('prefill');
  });
});
