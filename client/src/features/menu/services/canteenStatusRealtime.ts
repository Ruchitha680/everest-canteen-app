import { Platform } from 'react-native';

import type { ServiceStatus } from '../types';
import { remoteSyncEnabled } from './menuApi';
import { subscribeToSseStream } from '../../../services/api/sseClient';

export function realtimeCanteenStatusSupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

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
