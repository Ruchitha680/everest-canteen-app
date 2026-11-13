import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ServiceStatus } from '../types';
import { logger } from '../../../utils/logger';
import {
  fetchRemoteCanteenStatus,
  pushRemoteCanteenStatus,
  remoteSyncEnabled,
} from './menuApi';
import { subscribeRemoteCanteenStatus } from './menuRealtime';
import { subscribeWithRealtimeRecovery } from '../../../services/realtimeRecovery';

const CANTEEN_STATUS_STORAGE_KEY = 'canteen.status.v1';

let warnedSnapshotFailed = false;

function warnSnapshotFailedOnce(): void {
  if (warnedSnapshotFailed) {
    return;
  }
  warnedSnapshotFailed = true;
  logger.warn(
    'Canteen status realtime snapshot failed: showing the cached status. ' +
      'Live status updates may be stale until the connection recovers.',
  );
}

function isServiceStatus(value: unknown): value is ServiceStatus {
  return value === 'open' || value === 'paused';
}

export async function loadCanteenStatus(): Promise<ServiceStatus | null> {
  try {
    const raw = await AsyncStorage.getItem(CANTEEN_STATUS_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isServiceStatus(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveCanteenStatus(status: ServiceStatus): Promise<void> {
  try {
    await AsyncStorage.setItem(
      CANTEEN_STATUS_STORAGE_KEY,
      JSON.stringify(status),
    );
  } catch (error) {
    logger.warn(
      `Canteen status write failed for "${CANTEEN_STATUS_STORAGE_KEY}"`,
      error,
    );
  }
}

export async function fetchAndCacheRemoteCanteenStatus(): Promise<ServiceStatus | null> {
  const status = await fetchRemoteCanteenStatus();
  if (status === null) {
    return null;
  }
  await saveCanteenStatus(status);
  return status;
}

export async function syncCanteenStatusChange(
  status: ServiceStatus,
): Promise<void> {
  await pushRemoteCanteenStatus(status);
}

export function subscribeToCanteenStatus(handler: () => void): () => void {
  const unsubscribers: Array<() => void> = [];

  if (Platform.OS === 'web') {
    const listener = (event: StorageEvent) => {
      if (event.key === CANTEEN_STATUS_STORAGE_KEY || event.key === null) {
        handler();
      }
    };
    window.addEventListener('storage', listener);
    unsubscribers.push(() => window.removeEventListener('storage', listener));
  }

  if (remoteSyncEnabled()) {
    try {
      unsubscribers.push(
        subscribeWithRealtimeRecovery<ServiceStatus>({
          subscribe: (onStatus, onError) =>
            subscribeRemoteCanteenStatus(onStatus, onError),
          refresh: fetchRemoteCanteenStatus,
          onValue: (status) => void saveCanteenStatus(status).then(handler),
          onError: warnSnapshotFailedOnce,
        }),
      );
    } catch {
      warnSnapshotFailedOnce();
    }
  }

  return () => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}
