import { TextDecoder, TextEncoder } from 'util';

import { subscribeToSseStream } from './sseClient';

Object.assign(globalThis, { TextDecoder, TextEncoder });

jest.mock('../registrationApi', () => ({
  apiBaseUrl: () => 'http://api.test',
}));

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

function sseBody(
  chunks: string[],
  closedAtEnd = false,
): { getReader: () => unknown } {
  const encoder = new TextEncoder();
  let index = 0;
  return {
    getReader: () => ({
      read: async () => {
        if (index >= chunks.length) {
          if (closedAtEnd) {
            return { done: true, value: undefined };
          }
          // SSE connections stay open indefinitely; the caller decides when
          // to abort via its unsubscribe.
          return new Promise(() => undefined);
        }
        const value = encoder.encode(chunks[index]!);
        index += 1;
        return { done: false, value };
      },
    }),
  };
}

function mockStreamResponse(
  chunks: string[],
  ok = true,
  closedAtEnd = false,
): void {
  mockFetch.mockResolvedValue({
    ok,
    body: sseBody(chunks, closedAtEnd),
  });
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function waitFor(predicate: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (predicate()) {
      return;
    }
    await flush();
  }
  throw new Error('Timed out waiting for condition');
}

describe('subscribeToSseStream', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('requests the path with a bearer token and delivers parsed payloads', async () => {
    mockStreamResponse(['data: {"items":[1]}\n\n', 'data: {"items":[2]}\n\n']);
    const onPayload = jest.fn();

    const unsubscribe = subscribeToSseStream({
      path: '/api/v1/menu/items/stream',
      onPayload,
      getAuthToken: async () => 'token-123',
    });

    await waitFor(() => onPayload.mock.calls.length >= 2);

    expect(mockFetch).toHaveBeenCalledWith(
      'http://api.test/api/v1/menu/items/stream',
      expect.objectContaining({
        headers: { Authorization: 'Bearer token-123' },
      }),
    );
    expect(onPayload.mock.calls[0]![0]).toEqual({ items: [1] });
    expect(onPayload.mock.calls[1]![0]).toEqual({ items: [2] });

    unsubscribe();
  });

  it('ignores keepalive comments and malformed lines', async () => {
    mockStreamResponse([
      ':keepalive\n\n',
      'data: {"status":"open"}\n\n',
      'not a data line\n\n',
    ]);
    const onPayload = jest.fn();
    const onError = jest.fn();

    const unsubscribe = subscribeToSseStream({
      path: '/api/v1/canteen/status/stream',
      onPayload,
      onError,
    });

    await waitFor(() => onPayload.mock.calls.length >= 1);
    await flush();

    expect(onPayload).toHaveBeenCalledWith({ status: 'open' });
    expect(onError).not.toHaveBeenCalled();

    unsubscribe();
  });

  it('calls onError when the response is not ok', async () => {
    mockStreamResponse([], false);
    const onError = jest.fn();
    const unsubscribe = subscribeToSseStream({
      path: '/api/v1/orders/stream',
      onPayload: jest.fn(),
      onError,
    });
    await waitFor(() => onError.mock.calls.length >= 1);
    expect(onError).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('calls onError when the server closes the stream', async () => {
    mockStreamResponse(['data: {"orders":[]}\n\n'], true, true);
    const onError = jest.fn();
    const unsubscribe = subscribeToSseStream({
      path: '/api/v1/kitchen/orders/stream',
      onPayload: jest.fn(),
      onError,
    });
    await waitFor(() => onError.mock.calls.length >= 1);
    expect(onError).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('does not call onError after unsubscribe aborts the fetch', async () => {
    mockStreamResponse(['data: {"orders":[]}\n\n', 'data: {"orders":[]}\n\n']);
    const onError = jest.fn();
    const unsubscribe = subscribeToSseStream({
      path: '/api/v1/orders/stream',
      onPayload: jest.fn(),
      onError,
    });
    await flush();
    unsubscribe();
    await flush();
    expect(onError).not.toHaveBeenCalled();
  });

  it('calls onError on network failure without OAuth token fetch blocking', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));
    const onError = jest.fn();
    const unsubscribe = subscribeToSseStream({
      path: '/api/v1/tickets/stream',
      onPayload: jest.fn(),
      onError,
      getAuthToken: async () => 'token',
    });
    await waitFor(() => onError.mock.calls.length >= 1);
    expect(onError).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
