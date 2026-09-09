import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MenuItem } from '../types';
import {
  fetchRemoteMenuItems,
  pushMenuItemDelete,
  pushMenuItemPatch,
  pushNewMenuItem,
  remoteSyncEnabled,
  seedRemoteMenuItems,
} from './menuApi';
import {
  realtimeMenuItemsSSESupported,
  realtimeMenuSupported,
  subscribeRemoteMenu,
  subscribeRemoteMenuItemsSSE,
} from './menuRealtime';

const MENU_ITEMS_STORAGE_KEY = 'menu.items.v1';
const SEED_PUSHED_STORAGE_KEY = 'menu.seedPushed.v1';

/** How often a synced client polls the shared API for chef changes. */
export const REMOTE_POLL_INTERVAL_MS = 2000;

/**
 * Default ceiling applied to persisted items that predate the maxQuantity
 * field, so existing cached menus still cap orders at a sane limit.
 */
const FALLBACK_MAX_QUANTITY = 20;

function normalizeItems(items: MenuItem[]): MenuItem[] {
  return items.map((item) => ({
    ...item,
    maxQuantity:
      item.maxQuantity === undefined ? FALLBACK_MAX_QUANTITY : item.maxQuantity,
  }));
}

/**
 * Loads the persisted menu item list. Returns null when nothing valid is
 * stored yet so callers can fall back to the seeded data.
 */
export async function loadMenuItems(): Promise<MenuItem[] | null> {
  try {
    const raw = await AsyncStorage.getItem(MENU_ITEMS_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    return normalizeItems(parsed as MenuItem[]);
  } catch {
    return null;
  }
}

/**
 * Persists the full menu item list under a single storage key.
 * Storage failures are swallowed: the in-memory list stays authoritative
 * for the running session and the next successful change re-persists it.
 */
export async function saveMenuItems(items: MenuItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MENU_ITEMS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Non-fatal: persistence is best-effort until a real backend exists.
  }
}

let warnedRemoteUnavailable = false;

function warnRemoteUnavailableOnce(): void {
  if (warnedRemoteUnavailable) {
    return;
  }
  warnedRemoteUnavailable = true;
  console.warn(
    'Menu remote sync unavailable: the shared store is not accepting changes. ' +
      'The app will keep serving the local copy until the server recovers.',
  );
}

function logUnsynced(operation: string, rejected: boolean): void {
  if (rejected) {
    warnRemoteUnavailableOnce();
    console.warn(
      `Menu remote sync: ${operation} could not be synced ` +
        '(the server rejected the write).',
    );
  } else {
    console.info(`Menu remote sync disabled: ${operation} stays local only.`);
  }
}

let warnedSnapshotFailed = false;

function warnSnapshotFailedOnce(): void {
  if (warnedSnapshotFailed) {
    return;
  }
  warnedSnapshotFailed = true;
}

/**
 * Pulls the shared list from the API and refreshes the local cache with it.
 * Returns null when remote sync is off or unreachable (offline tolerance).
 */
export async function fetchAndCacheRemoteItems(): Promise<MenuItem[] | null> {
  const items = await fetchRemoteMenuItems();
  if (items === null) {
    if (remoteSyncEnabled()) {
      warnRemoteUnavailableOnce();
    }
    return null;
  }
  await saveMenuItems(items);
  return items;
}

/** Fire-and-forget push of a newly created item to the shared store. */
export async function syncCreatedItem(item: MenuItem): Promise<void> {
  const pushed = await pushNewMenuItem(item);
  if (!pushed) {
    logUnsynced('create', remoteSyncEnabled());
  }
}

/** Fire-and-forget push of an item edit or hide/show toggle. */
export async function syncUpdatedItem(
  id: string,
  patch: Partial<Omit<MenuItem, 'id'>>,
): Promise<void> {
  const pushed = await pushMenuItemPatch(id, patch);
  if (!pushed) {
    logUnsynced(`update of "${id}"`, remoteSyncEnabled());
  }
}

/** Fire-and-forget removal of an item from the shared store. */
export async function syncDeletedItem(id: string): Promise<void> {
  const pushed = await pushMenuItemDelete(id);
  if (!pushed) {
    logUnsynced(`delete of "${id}"`, remoteSyncEnabled());
  }
}

/**
 * One-time idempotent bootstrap of the shared store from the static seed
 * dataset (spec 007 FR-6). Safe to call on every launch: it only pushes
 * when remote sync is on, the flag was never set, and the server accepted.
 */
export async function seedRemoteMenuIfFirstRun(
  seedItems: MenuItem[],
): Promise<void> {
  if (!remoteSyncEnabled()) {
    return;
  }
  try {
    const alreadySeeded =
      (await AsyncStorage.getItem(SEED_PUSHED_STORAGE_KEY)) === '1';
    if (alreadySeeded) {
      return;
    }
    const result = await seedRemoteMenuItems(seedItems);
    if (result !== null) {
      await AsyncStorage.setItem(SEED_PUSHED_STORAGE_KEY, '1');
    }
  } catch {
    // Flag handling must never break app startup.
  }
}

/**
 * Notifies the handler when the stored menu changes underneath the app:
 * another web tab wrote it (browser `storage` events fire only in tabs other
 * than the writer), the Firestore subscription pushed an update (web), the
 * SSE channel pushed an update (Android), or the polling fallback found
 * fresher data. Returns an unsubscribe function.
 */
export function subscribeToMenuItems(handler: () => void): () => void {
  const unsubscribers: Array<() => void> = [];

  if (Platform.OS === 'web') {
    const listener = (event: StorageEvent) => {
      if (event.key === MENU_ITEMS_STORAGE_KEY || event.key === null) {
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
        const remote = await fetchRemoteMenuItems();
        if (stopped || remote === null) {
          return;
        }
        const currentRaw = await AsyncStorage.getItem(MENU_ITEMS_STORAGE_KEY);
        if (JSON.stringify(remote) !== currentRaw) {
          await saveMenuItems(remote);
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
    if (realtimeMenuSupported()) {
      try {
        unsubscribers.push(
          subscribeRemoteMenu(
            (items) => {
              void saveMenuItems(items).then(handler);
            },
            // Snapshot failed (network/rules): leave the last items on screen.
            // Polling over HTTP on a timer would add steady load on web, so we
            // avoid it; the screen refetches on focus/mount instead.
            () => {
              warnSnapshotFailedOnce();
            },
          ),
        );
      } catch {
        // Firebase init can throw when the web config is incomplete.
        warnSnapshotFailedOnce();
      }
    } else if (realtimeMenuItemsSSESupported()) {
      let fellBack = false;
      const startFallbackPolling = () => {
        if (!fellBack) {
          fellBack = true;
          stopPolling = startPolling();
        }
      };
      try {
        unsubscribers.push(
          subscribeRemoteMenuItemsSSE(
            (items) => {
              void saveMenuItems(items).then(handler);
            },
            // SSE failed (network/server down): degrade to the 2-second poll
            // so changes are still picked up.
            startFallbackPolling,
          ),
        );
      } catch {
        startFallbackPolling();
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
