import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MenuItem } from '../types';
import { logger } from '../../../utils/logger';
import {
  fetchRemoteMenuItems,
  pushMenuItemDelete,
  pushMenuItemPatch,
  pushNewMenuItem,
  remoteSyncEnabled,
  seedRemoteMenuItems,
} from './menuApi';
import { uploadMenuItemPhoto, type PreparedMenuImage } from './menuImageApi';
import {
  realtimeMenuItemsSSESupported,
  realtimeMenuSupported,
  subscribeRemoteMenu,
  subscribeRemoteMenuItemsSSE,
} from './menuRealtime';

/**
 * `v2` drops every cached `/images/food/...` path. Those photos moved to Cloud
 * Storage in spec 017, so a `v1` cache would render placeholders until it
 * expired on its own — and `MenuDataContext` only overwrites from the remote
 * once its in-flight writes have settled, which can leave a stale value on
 * screen for longer than a cache that is wrong from the first frame.
 */
const MENU_ITEMS_STORAGE_KEY = 'menu.items.v2';
const SEED_PUSHED_STORAGE_KEY = 'menu.seedPushed.v1';

export const REMOTE_POLL_INTERVAL_MS = 2000;

const FALLBACK_MAX_QUANTITY = 20;

function normalizeItems(items: MenuItem[]): MenuItem[] {
  return items.map((item) => ({
    ...item,
    maxQuantity:
      item.maxQuantity === undefined ? FALLBACK_MAX_QUANTITY : item.maxQuantity,
  }));
}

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
 * `blob:` and `file:` URIs are live only inside the tab that made them, so a
 * cached one is dead weight that would show as a broken photo after a reload.
 * They are dropped on the way in; the upload's remote URL replaces them.
 *
 * `http(s)` is the only shape that survives: every menu photo is a Cloud
 * Storage public URL, since spec 017 moved the bundled seed images there.
 */
function withoutLocalImageUris(items: MenuItem[]): MenuItem[] {
  return items.map((item) =>
    item.imageUrl !== null && !/^https?:\/\//.test(item.imageUrl)
      ? { ...item, imageUrl: null }
      : item,
  );
}

export async function saveMenuItems(items: MenuItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MENU_ITEMS_STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    logger.warn(
      `Menu cache write failed for "${MENU_ITEMS_STORAGE_KEY}"`,
      error,
    );
  }
}

let warnedRemoteUnavailable = false;

function warnRemoteUnavailableOnce(): void {
  if (warnedRemoteUnavailable) {
    return;
  }
  warnedRemoteUnavailable = true;
  logger.warn(
    'Menu remote sync unavailable: the shared store is not accepting changes. ' +
      'The app will keep serving the local copy until the server recovers.',
  );
}

function logUnsynced(operation: string, rejected: boolean): void {
  if (rejected) {
    warnRemoteUnavailableOnce();
    logger.warn(
      `Menu remote sync: ${operation} could not be synced ` +
        '(the server rejected the write).',
    );
  } else {
    logger.info(`Menu remote sync disabled: ${operation} stays local only.`);
  }
}

let warnedSnapshotFailed = false;

function warnSnapshotFailedOnce(): void {
  if (warnedSnapshotFailed) {
    return;
  }
  warnedSnapshotFailed = true;
  logger.warn(
    'Menu realtime snapshot failed: falling back to the cached copy. ' +
      'Live menu updates may be stale until the connection recovers.',
  );
}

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

/**
 * Pushes a newly created item. Resolves `true` when the server accepted it, so
 * callers that must follow up with a dependent write (the photo upload needs
 * the item to already exist) can gate on it.
 */
export async function syncCreatedItem(item: MenuItem): Promise<boolean> {
  const pushed = await pushNewMenuItem(item);
  if (!pushed) {
    logUnsynced('create', remoteSyncEnabled());
  }
  return pushed;
}

export async function syncUpdatedItem(
  id: string,
  patch: Partial<Omit<MenuItem, 'id'>>,
): Promise<void> {
  const pushed = await pushMenuItemPatch(id, patch);
  if (!pushed) {
    logUnsynced(`update of "${id}"`, remoteSyncEnabled());
  }
}

export async function syncDeletedItem(id: string): Promise<void> {
  const pushed = await pushMenuItemDelete(id);
  if (!pushed) {
    logUnsynced(`delete of "${id}"`, remoteSyncEnabled());
  }
}

export interface ItemPhotoUploadResult {
  /** Stored public URL of the photo, or `null` when no photo is stored. */
  imageUrl: string | null;
  /**
   * The server's own reason the upload was rejected, or `null` when it landed
   * or never ran. The caller needs this to tell "uploaded" apart from
   * "silently did not happen" - the two look identical from a `null` URL.
   */
  error: string | null;
}

/**
 * Uploads an item photo. Resolves the stored public URL, or `null` when the
 * upload did not happen — offline, rejected, or simply not needed. Never
 * throws: a missing photo must not take down the item save that carries it.
 */
export async function syncItemPhotoUpload(
  id: string,
  image: PreparedMenuImage,
): Promise<ItemPhotoUploadResult> {
  if (!remoteSyncEnabled()) {
    return { imageUrl: null, error: null };
  }
  try {
    return { imageUrl: await uploadMenuItemPhoto(id, image), error: null };
  } catch (error) {
    logUnsynced(`photo upload for "${id}"`, true);
    const message = (error as Error).message;
    logger.warn(`Menu photo upload for "${id}" was rejected: ${message}`);
    return { imageUrl: null, error: message };
  }
}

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
  } catch (error) {
    logger.warn(
      `Menu seed flag update failed for "${SEED_PUSHED_STORAGE_KEY}"`,
      error,
    );
  }
}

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
            () => {
              warnSnapshotFailedOnce();
            },
          ),
        );
      } catch {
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
          subscribeRemoteMenuItemsSSE((items) => {
            void saveMenuItems(items).then(handler);
          }, startFallbackPolling),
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
