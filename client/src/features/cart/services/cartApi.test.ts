import { ApiError } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { addItemToCart, getCart, setCart } from './cartApi';
import { remoteSyncEnabled } from '../../menu/services/menuApi';

jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: jest.fn(),
}));

const mockRemoteSyncEnabled = jest.mocked(remoteSyncEnabled);
const mockGetFirebaseAuth = jest.mocked(getFirebaseAuth);

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const VALID_CART_BODY = {
  cart: {
    items: [{ itemId: 'momo-1', name: 'Chicken Momo', unitPrice: 120, qty: 2 }],
    updatedAt: 1787571800577,
  },
};

describe('cartApi', () => {
  const fetchMock = jest.fn();
  const originalFetch = globalThis.fetch;
  const originalGate = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
  const originalBase = process.env.EXPO_PUBLIC_API_BASE_URL;

  function signedInUser(token: string | null) {
    return {
      getIdToken: token
        ? jest.fn().mockResolvedValue(token)
        : jest.fn().mockRejectedValue(new Error('token unavailable')),
    };
  }

  beforeEach(() => {
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    mockRemoteSyncEnabled.mockReset();
    mockRemoteSyncEnabled.mockReturnValue(true);
    mockGetFirebaseAuth.mockReset();
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: signedInUser('tok-cart'),
    } as never);
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = originalGate;
    process.env.EXPO_PUBLIC_API_BASE_URL = originalBase;
  });

  it('stays local-only when the remote sync gate is off', async () => {
    mockRemoteSyncEnabled.mockReturnValue(false);

    await expect(addItemToCart('momo-1')).resolves.toEqual({
      ok: true,
      synced: false,
    });
    await expect(setCart({ 'momo-1': 2 })).resolves.toEqual({
      ok: true,
      synced: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays local-only when no user is signed in (pre-auth behaviour)', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null } as never);

    await expect(addItemToCart('momo-1')).resolves.toEqual({
      ok: true,
      synced: false,
    });
    await expect(setCart({ 'momo-1': 2 })).resolves.toEqual({
      ok: true,
      synced: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays local-only when the ID token cannot be minted', async () => {
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: signedInUser(null),
    } as never);

    const result = await addItemToCart('momo-1');

    expect(result).toEqual({ ok: true, synced: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts a single add to the server and reports synced', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, VALID_CART_BODY));

    await expect(addItemToCart('momo-1')).resolves.toEqual({
      ok: true,
      synced: true,
      cart: VALID_CART_BODY.cart,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/cart/items',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tok-cart',
        },
        body: JSON.stringify({ itemId: 'momo-1' }),
      }),
    );
  });

  it('mirrors the full quantities map through PUT /api/v1/cart', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { cart: { items: [], updatedAt: 2 } }),
    );

    await expect(
      setCart({ 'snacks-samosa': 2, 'breakfast-idli': 0, gone: 3 }),
    ).resolves.toEqual({
      ok: true,
      synced: true,
      cart: { items: [], updatedAt: 2 },
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/api/v1/cart');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer tok-cart',
    });
    expect(init.body).toBe(
      JSON.stringify({
        items: [
          { itemId: 'snacks-samosa', qty: 2 },
          { itemId: 'gone', qty: 3 },
        ],
      }),
    );
  });

  it.each([
    [409, 'CONFLICT'],
    [404, 'NOT_FOUND'],
    [401, 'UNAUTHORIZED'],
    [400, 'VALIDATION'],
  ])(
    'surfaces server failures as ApiError with status %i and code %s',
    async (status, code) => {
      fetchMock.mockResolvedValue(
        jsonResponse(status, {
          error: { code, message: 'rejected' },
        }),
      );

      await expect(addItemToCart('momo-1')).rejects.toMatchObject({
        status,
        code,
        message: 'rejected',
      });
    },
  );

  it('surfaces server validation errors instead of pretending success', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(409, {
        error: { code: 'CONFLICT', message: 'currently unavailable' },
      }),
    );

    await expect(addItemToCart('snacks-samosa')).rejects.toBeInstanceOf(
      ApiError,
    );
    await expect(addItemToCart('snacks-samosa')).rejects.toMatchObject({
      code: 'CONFLICT',
      message: 'currently unavailable',
    });
  });

  it('returns null for getCart when the user has no server cart', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { cart: null }));

    await expect(getCart()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/cart',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer tok-cart' },
      }),
    );
  });

  it('returns the parsed server cart from getCart', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, VALID_CART_BODY));

    await expect(getCart()).resolves.toEqual(VALID_CART_BODY.cart);
  });

  it('stays local-only (null) for getCart when the sync gate is off', async () => {
    mockRemoteSyncEnabled.mockReturnValue(false);

    await expect(getCart()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays local-only (null) for getCart when no user is signed in', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null } as never);

    await expect(getCart()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects malformed getCart payloads instead of restoring blind', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { cart: { items: 'nope' } }));

    await expect(getCart()).rejects.toMatchObject({
      code: 'UNKNOWN',
      message: 'Malformed cart response',
    });
  });

  it('maps transport failures to a NETWORK ApiError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(addItemToCart('momo-1')).rejects.toMatchObject({
      code: 'NETWORK',
      status: 0,
    });
  });

  it('rejects malformed success payloads instead of syncing blind', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { cart: { items: 'nope' } }));

    await expect(addItemToCart('momo-1')).rejects.toMatchObject({
      code: 'UNKNOWN',
      message: 'Malformed cart response',
    });
  });

  it('rejects payloads containing any invalid cart entry', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        cart: {
          items: [
            VALID_CART_BODY.cart.items[0],
            { itemId: 42, name: null, unitPrice: 'x', qty: -1 },
          ],
          updatedAt: 1787571800577,
        },
      }),
    );

    await expect(addItemToCart('momo-1')).rejects.toMatchObject({
      code: 'UNKNOWN',
      message: 'Malformed cart response',
    });
  });
});
