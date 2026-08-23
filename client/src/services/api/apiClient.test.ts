import { ApiError, apiGet, apiPost, getApiBaseUrl } from './apiClient';

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('apiClient', () => {
  const originalBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:5000';
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = originalBaseUrl;
  });

  it('posts JSON payloads to the configured base URL and parses the response', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { user: { id: 'u1' } }));

    const result = await apiPost<{ user: { id: string } }>(
      '/api/users/register',
      { username: 'Aayush' },
    );

    expect(result).toEqual({ user: { id: 'u1' } });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:5000/api/users/register',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'Aayush' }),
      }),
    );
  });

  it('performs GET requests and parses the response', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { status: 'ok' }));

    const result = await apiGet<{ status: string }>('/api/status');

    expect(result).toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:5000/api/status',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('maps error envelopes to a typed ApiError carrying status and code', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(409, {
        error: {
          code: 'CONFLICT',
          message: 'An account with this email already exists',
        },
      }),
    );

    const promise = apiPost('/api/users/register', {});

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'An account with this email already exists',
    });
  });

  it('wraps network failures in an ApiError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(apiGet('/api/status')).rejects.toMatchObject({
      code: 'NETWORK',
    });
  });

  it('reads the base URL from the environment at call time', () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://example.com';

    expect(getApiBaseUrl()).toBe('http://example.com');
  });
});
