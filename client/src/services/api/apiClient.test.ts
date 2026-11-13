import {
  ApiError,
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
} from './apiClient';
import { onNetworkRequestFailed } from './networkEvents';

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

  it('emits networkRequestFailed on connection-level failure', async () => {
    const listener = jest.fn();
    const unsubscribe = onNetworkRequestFailed(listener);
    mockFetchOnce(async () => {
      throw new Error('offline');
    });

    await expect(apiGet('/api/v1/orders')).rejects.toBeInstanceOf(ApiError);

    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('does not emit networkRequestFailed when the request was aborted', async () => {
    const listener = jest.fn();
    const unsubscribe = onNetworkRequestFailed(listener);
    const abortError = Object.assign(new Error('Aborted'), {
      name: 'AbortError',
    });
    mockFetchOnce(async () => {
      throw abortError;
    });

    await expect(apiGet('/api/v1/orders')).rejects.toMatchObject({
      code: 'NETWORK',
      status: 0,
    });

    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('does not emit networkRequestFailed for abort rejections phrased as messages', async () => {
    const listener = jest.fn();
    const unsubscribe = onNetworkRequestFailed(listener);
    mockFetchOnce(async () => {
      throw new Error('The operation was aborted');
    });

    await expect(apiGet('/api/v1/orders')).rejects.toBeInstanceOf(ApiError);

    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('still emits for errors that are not aborts', async () => {
    const listener = jest.fn();
    const unsubscribe = onNetworkRequestFailed(listener);
    mockFetchOnce(async () => {
      throw new TypeError('Network request failed');
    });

    await expect(apiGet('/api/v1/orders')).rejects.toBeInstanceOf(ApiError);

    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('does not emit networkRequestFailed on successful responses', async () => {
    const listener = jest.fn();
    const unsubscribe = onNetworkRequestFailed(listener);
    mockFetchOnce(async () => jsonResponse(200, { ok: 1 }));

    await apiGet('/api/v1/orders');

    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('does not emit networkRequestFailed on HTTP error responses', async () => {
    const listener = jest.fn();
    const unsubscribe = onNetworkRequestFailed(listener);
    mockFetchOnce(async () =>
      jsonResponse(500, { error: { code: 'INTERNAL', message: 'boom' } }),
    );

    await expect(apiGet('/api/v1/orders')).rejects.toBeInstanceOf(ApiError);

    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('merges caller-supplied extra headers into the request', async () => {
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, {}));

    await apiGet('/api/v1/orders', {
      authToken: 't',
      headers: { 'X-Trace': 'abc' },
    });

    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers['X-Trace']).toBe('abc');
    expect(headers.Authorization).toBe('Bearer t');
  });

  it('tolerates a non-JSON error body with a default message', async () => {
    mockFetchOnce(async () => {
      return {
        ok: false,
        status: 500,
        json: async () => {
          throw new Error('not json');
        },
      } as unknown as Response;
    });

    await expect(apiGet('/api/v1/orders')).rejects.toMatchObject({
      name: 'ApiError',
      status: 500,
      code: 'UNKNOWN',
      message: 'Request failed with status 500',
    });
  });

  it('supports PATCH requests', async () => {
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, { ok: 1 }));

    await expect(
      apiPatch('/api/v1/items/1', { name: 'x' }, { authToken: 't' }),
    ).resolves.toEqual({ ok: 1 });
    expect(fetchMock.mock.calls[0][1].method).toBe('PATCH');
  });

  it('supports DELETE requests', async () => {
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, { ok: 1 }));

    await expect(
      apiDelete('/api/v1/items/1', { authToken: 't' }),
    ).resolves.toEqual({ ok: 1 });
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
  });

  it('supports PUT requests', async () => {
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, { ok: 1 }));

    await expect(
      apiPut('/api/v1/status', { status: 'paused' }, { authToken: 't' }),
    ).resolves.toEqual({ ok: 1 });
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
  });
});

describe('apiClient URL construction (regression: base-url doubling on Android)', () => {
  it('prepends the base URL exactly once to a relative path', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, {}));

    await apiGet('/api/v1/users/profile?email=test%40example.com');

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe(
      'https://api.example.com/api/v1/users/profile?email=test%40example.com',
    );
  });

  it('strips trailing slashes from the base URL before joining', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com///';
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, {}));

    await apiGet('/api/v1/users/profile');

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe('https://api.example.com/api/v1/users/profile');
  });

  it('never produces a URL where the base appears twice', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';
    const fetchMock = mockFetchOnce(async () => jsonResponse(200, {}));

    await apiGet('/api/v1/users/profile?email=a%40b.co');

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    const baseCount = calledUrl.split('https://api.example.com').length - 1;
    expect(baseCount).toBe(1);
  });
});
