import { ApiError } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { addItemToCart } from './cartApi';
import { remoteSyncEnabled } from '../../menu/services/menuApi';

jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: jest.fn(),
}));

jest.mock('../../../services/registrationApi', () => ({
  apiBaseUrl: jest.fn(() => 'http://localhost:3000'),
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

describe('cartApi.addItemToCart', () => {
  const fetchMock = jest.fn();
  const originalGate = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;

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
      currentUser: signedInUser('id-token-1'),
    } as never);
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = originalGate;
  });

  it('stays local-only when the remote sync gate is off', async () => {
    mockRemoteSyncEnabled.mockReturnValue(false);

    const result = await addItemToCart('momo-1');

    expect(result).toEqual({ ok: true, synced: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays local-only when no user is signed in', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null } as never);

    const result = await addItemToCart('momo-1');

    expect(result).toEqual({ ok: true, synced: false });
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

  it('posts the bearer-authenticated itemId and returns the parsed cart', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, VALID_CART_BODY));

    const result = await addItemToCart('momo-1');

    expect(result.synced).toBe(true);
    expect(result.cart).toEqual(VALID_CART_BODY.cart);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/cart/items',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer id-token-1',
        },
        body: JSON.stringify({ itemId: 'momo-1' }),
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

  it('maps transport failures to a NETWORK ApiError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(addItemToCart('momo-1')).rejects.toBeInstanceOf(ApiError);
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
