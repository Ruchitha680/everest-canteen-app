import { fetchFeatureFlags } from './featureFlagsApi';

const ORIGINAL_FETCH = global.fetch;
const ORIGINAL_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

describe('featureFlagsApi', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test';
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = ORIGINAL_FETCH;
    if (ORIGINAL_BASE_URL === undefined) {
      delete process.env.EXPO_PUBLIC_API_BASE_URL;
    } else {
      process.env.EXPO_PUBLIC_API_BASE_URL = ORIGINAL_BASE_URL;
    }
  });

  it('requests the flag endpoint with the bearer token', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ flags: { refundFeature: true } }),
    });

    const result = await fetchFeatureFlags('token-1');

    expect(result).toEqual({ flags: { refundFeature: true } });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.test/api/v1/config/features',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer token-1',
        }),
      }),
    );
  });

  it('rejects when the endpoint is not authorised', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { code: 'UNAUTHORIZED', message: 'nope' } }),
    });

    await expect(fetchFeatureFlags('token-1')).rejects.toThrow();
  });
});
