import { ApiError, apiGet, apiPost } from './apiClient';

const ORIGINAL_FETCH = global.fetch;
const ORIGINAL_ENV = process.env.EXPO_PUBLIC_API_BASE_URL;

function mockFetchOnce(implementation: () => Promise<Response>): jest.Mock {
  const fetchMock = jest.fn().mockImplementation(implementation);
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://test-api';
});

afterEach(() => {
  global.fetch = ORIGINAL_FETCH;
  if (ORIGINAL_ENV === undefined) {
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
  } else {
    process.env.EXPO_PUBLIC_API_BASE_URL = ORIGINAL_ENV;
  }
});

describe('apiClient auth support (008-razorpay-place-order)', () => {
  it('sends no Authorization header when no token is given', async () => {
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, { ok: 1 }));

    await apiGet('/api/v1/orders');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://test-api/api/v1/orders',
      expect.objectContaining({ method: 'GET' }),
    );
    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers?.Authorization).toBeUndefined();
  });

  it('attaches the Bearer token for authenticated GET requests', async () => {
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, []));

    await apiGet('/api/v1/orders', { authToken: 'token-1' });

    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers.Authorization).toBe('Bearer token-1');
  });

  it('attaches the Bearer token alongside JSON content type on POST', async () => {
    const fetchMock = mockFetchOnce(async () =>
      jsonResponse(200, { razorpayOrderId: 'order_1' }),
    );

    await apiPost(
      '/api/v1/payments/order',
      { items: [{ itemId: 'a', quantity: 1 }] },
      { authToken: 'token-2' },
    );

    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers.Authorization).toBe('Bearer token-2');
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ items: [{ itemId: 'a', quantity: 1 }] }),
    );
  });

  it('maps error envelopes to ApiError with server code and message', async () => {
    mockFetchOnce(async () =>
      jsonResponse(400, {
        error: { code: 'VALIDATION', message: 'Invalid payment signature' },
      }),
    );

    await expect(
      apiPost('/api/v1/orders', {}, { authToken: 't' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'VALIDATION',
      message: 'Invalid payment signature',
    });
  });

  it('maps transport failures to a NETWORK ApiError', async () => {
    mockFetchOnce(async () => {
      throw new Error('offline');
    });

    const promise = apiGet('/api/v1/orders', { authToken: 't' });

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise.catch((e: ApiError) => e)).resolves.toMatchObject({
      code: 'NETWORK',
      status: 0,
    });
  });
});
