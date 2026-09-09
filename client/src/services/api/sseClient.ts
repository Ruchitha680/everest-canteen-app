import { apiBaseUrl } from '../registrationApi';

export interface SseStreamOptions {
  path: string;
  onPayload: (payload: unknown) => void;
  onError?: () => void;
  /**
   * Optional token resolver for the auth-gated streams (orders, kitchen,
   * tickets). Resolved inside the stream loop so the very first connection
   * already carries the bearer header.
   */
  getAuthToken?: () => Promise<string | null>;
}

/**
 * Opens a Server-Sent Events connection to the given API path and delivers
 * each `data:` payload to `onPayload`. Uses the native `fetch` streaming API
 * (supported on React Native) with an optional bearer token for the
 * auth-gated streams. Returns an unsubscribe function that tears down the
 * reader and aborts the fetch.
 */
export function subscribeToSseStream(options: SseStreamOptions): () => void {
  const { path, onPayload, onError, getAuthToken } = options;
  const controller = new AbortController();
  let stopped = false;

  void (async () => {
    try {
      const headers: Record<string, string> = {};
      if (getAuthToken) {
        const token = await getAuthToken();
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }
      const response = await fetch(`${apiBaseUrl()}${path}`, {
        signal: controller.signal,
        headers,
      });

      if (!response.ok || !response.body) {
        onError?.();
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              onPayload(JSON.parse(line.slice(6)) as unknown);
            } catch {
              // Malformed JSON — ignore and continue reading.
            }
          }
          // SSE comments (":keepalive") are silently consumed.
        }
      }

      // Stream ended without an unsubscribe (server went away): let the
      // caller fall back to its polling channel.
      if (!stopped) {
        onError?.();
      }
    } catch (err: unknown) {
      if (stopped || (err as Error)?.name === 'AbortError') {
        return;
      }
      onError?.();
    }
  })();

  return () => {
    stopped = true;
    controller.abort();
  };
}
