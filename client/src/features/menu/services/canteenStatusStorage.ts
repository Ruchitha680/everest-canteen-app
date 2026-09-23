import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ServiceStatus } from '../types';
import {
  fetchRemoteCanteenStatus,
  pushRemoteCanteenStatus,
  remoteSyncEnabled,
} from './menuApi';
import { subscribeRemoteCanteenStatus } from './menuRealtime';
import {
  realtimeCanteenStatusSupported,
  subscribeRemoteCanteenStatusSSE,
} from './canteenStatusRealtime';
import { REMOTE_POLL_INTERVAL_MS } from './menuStorage';

const CANTEEN_STATUS_STORAGE_KEY = 'canteen.status.v1';

let warnedSnapshotFailed = false;

function warnSnapshotFailedOnce(): void {
  if (warnedSnapshotFailed) {
    return;
  }
  warnedSnapshotFailed = true;
}

/**
 * Persistence + sync for the canteen Open/Paused toggle, mirroring the
 * menu item machinery in menuStorage.ts: an AsyncStorage cache for
 * instant paint and offline tolerance, a Firestore snapshot channel on
 * web, and an API poll fallback everywhere else.
 */

function isServiceStatus(value: unknown): value is ServiceStatus {
  return value === 'open' || value === 'paused';
}

/** Loads the cached status; null when nothing valid is stored yet. */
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

/** Persists the status; failures are non-fatal like the item cache. */
export async function saveCanteenStatus(status: ServiceStatus): Promise<void> {
  try {
    await AsyncStorage.setItem(
      CANTEEN_STATUS_STORAGE_KEY,
      JSON.stringify(status),
    );
  } catch {
    // Non-fatal: the in-memory state stays authoritative this session.
  }
}

/**
 * Adopts the shared status into the local cache. Returns null when remote
 * sync is off or unreachable; the caller keeps its current state then.
 */
export async function fetchAndCacheRemoteCanteenStatus(): Promise<ServiceStatus | null> {
  const status = await fetchRemoteCanteenStatus();
  if (status === null) {
    return null;
  }
  await saveCanteenStatus(status);
  return status;
}

/** Fire-and-forget push of a chef toggle to the shared store. */
export async function syncCanteenStatusChange(
  status: ServiceStatus,
): Promise<void> {
  await pushRemoteCanteenStatus(status);
}

/**
 * Notifies the handler when the shared status changes underneath this
 * client: another tab wrote it, the snapshot channel pushed, or the poll
 * fallback found a different value. Returns an unsubscribe function.
 */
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

  function startPolling(): () => void {
    let stopped = false;
    const timer = setInterval(() => {
      void (async () => {
        const previous = await loadCanteenStatus();
        const remote = await fetchAndCacheRemoteCanteenStatus();
        if (!stopped && remote !== null && remote !== previous) {
          handler();
        }
      })();
    }, REMOTE_POLL_INTERVAL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }

  let stopPolling: (() => void) | null = null;

  if (remoteSyncEnabled()) {
    if (Platform.OS === 'web') {
      try {
        unsubscribers.push(
          subscribeRemoteCanteenStatus(
            (status) => {
              void saveCanteenStatus(status).then(handler);
            },
            // Snapshot failed (network/rules): leave the known status on screen.
            // A 2s HTTP poll here would flood the web network tab, so we rely
            // on focus/mount refetches instead.
            () => {
              warnSnapshotFailedOnce();
            },
          ),
        );
      } catch {
        warnSnapshotFailedOnce();
      }
    } else if (realtimeCanteenStatusSupported()) {
      try {
        unsubscribers.push(
          subscribeRemoteCanteenStatusSSE(
            (status) => {
              void saveCanteenStatus(status).then(handler);
            },
            // SSE failed: degrade to polling.
            () => {
              stopPolling = stopPolling ?? startPolling();
            },
          ),
        );
      } catch {
        stopPolling = startPolling();
      }
    } else {
      stopPolling = startPolling();
    }
  }

  return () => {
    stopPolling?.();
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}
