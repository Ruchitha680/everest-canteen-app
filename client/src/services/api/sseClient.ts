import { apiBaseUrl } from '../registrationApi';

export interface SseStreamOptions {
  path: string;
  onPayload: (payload: unknown) => void;
  onError?: () => void;
  getAuthToken?: () => Promise<string | null>;
}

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
              // One malformed frame must not kill the stream; drop it and
              // keep reading the rest of the events.
            }
          }
        }
      }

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
