import { ApiError } from '../../../services/api/apiClient';
import { addItemToCart, setCart } from './cartApi';

const mockCurrentUserRef: {
  current: { getIdToken: () => Promise<string> } | null;
} = {
  current: {
    getIdToken: async () => 'tok-cart',
  },
};

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: mockCurrentUserRef.current }),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status < 400,
    status,
    json: async () => body,
  } as unknown as Response;
}

const CART_RESPONSE = {
  cart: {
    items: [{ itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 20, qty: 2 }],
    updatedAt: 1_756_000_000_000,
  },
};

describe('cartApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockCurrentUserRef.current = { getIdToken: async () => 'tok-cart' };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('stays local without an authenticated session (pre-auth behaviour)', async () => {
    mockCurrentUserRef.current = null;
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(addItemToCart('snacks-samosa')).resolves.toEqual({
      ok: true,
      synced: false,
    });
    await expect(setCart({ 'snacks-samosa': 2 })).resolves.toEqual({
      ok: true,
      synced: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts a single add to the server and reports synced', async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(CART_RESPONSE));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(addItemToCart('snacks-samosa')).resolves.toEqual({
      ok: true,
      synced: true,
      cart: CART_RESPONSE.cart,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/cart/items'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer tok-cart',
        }),
        body: JSON.stringify({ itemId: 'snacks-samosa' }),
      }),
    );
  });

  it('mirrors the full quantities map through PUT /api/v1/cart', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(jsonResponse({ cart: { items: [], updatedAt: 2 } }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      setCart({ 'snacks-samosa': 2, 'breakfast-idli': 0, gone: 3 }),
    ).resolves.toEqual({
      ok: true,
      synced: true,
      cart: { items: [], updatedAt: 2 },
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect(init.body).toBe(
      JSON.stringify({
        items: [
          { itemId: 'snacks-samosa', qty: 2 },
          { itemId: 'gone', qty: 3 },
        ],
      }),
    );
  });

  it('surfaces server validation errors instead of pretending success', async () => {
    globalThis.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { error: { code: 'CONFLICT', message: 'currently unavailable' } },
          409,
        ),
      ) as unknown as typeof fetch;

    await expect(addItemToCart('snacks-samosa')).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});
