import { Platform } from 'react-native';

import type { ServiceStatus } from '../types';
import { remoteSyncEnabled } from './menuApi';
import { subscribeToSseStream } from '../../../services/api/sseClient';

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
  return subscribeToSseStream({
    path: '/api/v1/canteen/status/stream',
    onPayload: (payload) => {
      const status = (payload as { status?: unknown } | null)?.status;
      if (status === 'open' || status === 'paused') {
        onStatus(status);
      }
    },
    onError,
  });
}
