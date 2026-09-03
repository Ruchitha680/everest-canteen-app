import { Platform } from 'react-native';

import type { ServiceStatus } from '../types';
import { remoteSyncEnabled } from './menuApi';
import { apiBaseUrl } from '../../../services/registrationApi';

/**
 * Real-time canteen status delivery for Android via Server-Sent Events.
 *
 * Web uses the Firebase JS SDK's onSnapshot listener (see menuRealtime.ts);
 * Android replaces the 2-second API poll with a persistent SSE connection
 * that the server pushes into whenever the chef toggles the Open/Paused
 * switch. No new npm packages are required — the native `fetch` API
 * supports streaming on React Native.
 */

export function realtimeCanteenStatusSupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

/**
 * Opens an SSE connection to `/api/v1/canteen/status/stream` and delivers
 * each pushed status to `onStatus`. The connection is kept alive by the
 * server's `:keepalive` comments. Returns an unsubscribe function that
 * tears down the reader and aborts the fetch.
 */
export function subscribeRemoteCanteenStatusSSE(
  onStatus: (status: ServiceStatus) => void,
  onError?: () => void,
): () => void {
  const controller = new AbortController();
  let stopped = false;

  void (async () => {
    try {
      const response = await fetch(
        `${apiBaseUrl()}/api/v1/canteen/status/stream`,
        { signal: controller.signal },
      );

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
              const payload = JSON.parse(line.slice(6)) as {
                status?: unknown;
              };
              if (payload.status === 'open' || payload.status === 'paused') {
                onStatus(payload.status);
              }
            } catch {
              // Malformed JSON — ignore and continue reading.
            }
          }
          // SSE comments (":keepalive") are silently consumed.
        }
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
