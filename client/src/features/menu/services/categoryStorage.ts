import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { MenuCategory } from '../types';
import {
  ALL_CATEGORY_ID,
  MENU_CATEGORIES,
  DEFAULT_CATEGORY_EMOJI,
} from '../data/menuData';
import {
  fetchRemoteCategories,
  pushCategoryDelete,
  pushNewCategory,
} from './categoryApi';
import {
  realtimeMenuCategoriesSSESupported,
  realtimeMenuSupported,
  subscribeRemoteMenuCategories,
  subscribeRemoteMenuCategoriesSSE,
} from './menuRealtime';
import { remoteSyncEnabled } from './menuApi';

const CATEGORIES_STORAGE_KEY = 'menu.categories.v1';

let warnedSnapshotFailed = false;

function warnSnapshotFailedOnce(): void {
  if (warnedSnapshotFailed) {
    return;
  }
  warnedSnapshotFailed = true;
}

/** How often a synced client polls the shared API for chef category changes. */
export const REMOTE_POLL_INTERVAL_MS = 2000;

/**
 * The built-in categories always present, including the "All" browsing
 * filter. Custom categories created by the chef are appended on top.
 */
export const BASE_CATEGORIES: MenuCategory[] = MENU_CATEGORIES;

/**
 * Merges any stored/remote custom categories onto the built-in bases,
 * deduping by id so defaults never appear twice.
 */
export function mergeCategories(
  bases: MenuCategory[],
  custom?: MenuCategory[] | null,
): MenuCategory[] {
  const byId = new Map(bases.map((category) => [category.id, category]));
  for (const category of custom ?? []) {
    if (!byId.has(category.id)) {
      byId.set(category.id, category);
    }
  }
  return orderCategories([...byId.values()]);
}

/**
 * Compares two category lists field-by-field. Used to skip no-op realtime
 * updates so a snapshot that delivered identical data doesn't churn consumers
 * (and, previously, reset an open item form).
 */
export function sameCategories(a: MenuCategory[], b: MenuCategory[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index]!;
    const right = b[index]!;
    if (
      left.id !== right.id ||
      left.label !== right.label ||
      left.emoji !== right.emoji ||
      left.isDefault !== right.isDefault
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Returns categories in the canonical filter-bar order: "All" first, then the
 * defaults (minus the trailing one), then any chef-created customs, and the
 * trailing default (currently "Other") pinned last. Relative order within each
 * group is preserved, so new custom categories appear just left of "Other".
 */
export function orderCategories(categories: MenuCategory[]): MenuCategory[] {
  if (categories.length === 0) {
    return [];
  }
  // The last default stays pinned at the end (e.g. "Other").
  let trailingDefaultIndex = -1;
  for (let index = categories.length - 1; index >= 0; index -= 1) {
    if (categories[index]!.isDefault === true) {
      trailingDefaultIndex = index;
      break;
    }
  }
  if (trailingDefaultIndex < 0) {
    return categories;
  }
  const head = categories.slice(0, trailingDefaultIndex);
  const tail = categories.slice(trailingDefaultIndex + 1);
  const leadingDefaults = head.filter(
    (category) => category.isDefault === true,
  );
  const customs = head.filter(
    (category) =>
      category.isDefault !== true && category.id !== ALL_CATEGORY_ID,
  );
  const all = head.find((category) => category.id === ALL_CATEGORY_ID);
  // Reachable only when trailingDefaultIndex >= 0.
  const trailingDefault = categories[trailingDefaultIndex]!;
  return [
    ...(all ? [all] : []),
    ...leadingDefaults,
    ...customs,
    ...tail,
    trailingDefault,
  ];
}

/** Loads the persisted custom categories; returns null when none stored. */
export async function loadCategories(): Promise<MenuCategory[] | null> {
  try {
    const raw = await AsyncStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MenuCategory[]) : null;
  } catch {
    return null;
  }
}

/** Persists only the custom categories (the bases are implicit). */
export async function saveCategories(
  categories: MenuCategory[],
): Promise<void> {
  try {
    const baseIds = new Set(BASE_CATEGORIES.map((category) => category.id));
    const custom = categories.filter((category) => !baseIds.has(category.id));
    await AsyncStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(custom));
  } catch {
    // Non-fatal: persistence is best-effort.
  }
}

/** Fire-and-forget push of a newly created category to the shared store. */
export async function syncCreatedCategory(
  category: MenuCategory,
): Promise<void> {
  await pushNewCategory(category);
}

/** Fire-and-forget removal of a category from the shared store. */
export async function syncDeletedCategory(id: string): Promise<void> {
  await pushCategoryDelete(id);
}

/**
 * Pulls the shared custom categories from the API and refreshes the local
 * cache with them. Returns the merged category list, or null when remote sync
 * is off/unreachable.
 */
export async function fetchAndCacheRemoteCategories(): Promise<
  MenuCategory[] | null
> {
  const custom = await fetchRemoteCategories();
  if (custom === null) {
    return null;
  }
  const merged = mergeCategories(BASE_CATEGORIES, custom);
  await saveCategories(merged);
  return merged;
}

/**
 * Factory for a category's initial shape. Custom categories are marked
 * non-default and get a fallback emoji when none is supplied.
 */
export function makeCategory(label: string, emoji?: string): MenuCategory {
  const trimmedLabel = label.trim();
  const trimmedEmoji = emoji?.trim();
  return {
    id: `custom-${Date.now()}`,
    label: trimmedLabel,
    emoji:
      trimmedEmoji && trimmedEmoji !== ''
        ? trimmedEmoji
        : DEFAULT_CATEGORY_EMOJI,
    isDefault: false,
  };
}

/**
 * Notifies the handler when the stored categories change underneath the app:
 * another web tab wrote it (browser `storage` events fire only in tabs other
 * than the writer), the Firestore subscription pushed an update (web), or the
 * polling fallback found fresher data. Mirrors subscribeToMenuItems in
 * menuStorage. Returns an unsubscribe function.
 */
export function subscribeToCategories(handler: () => void): () => void {
  const unsubscribers: Array<() => void> = [];

  if (Platform.OS === 'web') {
    const listener = (event: StorageEvent) => {
      if (event.key === CATEGORIES_STORAGE_KEY || event.key === null) {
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
        const remote = await fetchRemoteCategories();
        if (stopped || remote === null) {
          return;
        }
        const currentRaw = await AsyncStorage.getItem(CATEGORIES_STORAGE_KEY);
        if (JSON.stringify(remote) !== currentRaw) {
          await saveCategories(remote);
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
          subscribeRemoteMenuCategories(
            (categories) => {
              const currentRaw = AsyncStorage.getItem(CATEGORIES_STORAGE_KEY);
              // Firestore snapshots re-deliver the same data on every write in
              // the collection; only notify when it actually changed.
              void Promise.all([saveCategories(categories), currentRaw]).then(
                ([, raw]) => {
                  if (JSON.stringify(categories) !== raw) {
                    handler();
                  }
                },
              );
            },
            // On web a failed snapshot just leaves the last list on screen;
            // polling would re-fetch over HTTP on a timer and add load, so we
            // avoid it. The screen refetches on focus/mount instead.
            () => {
              warnSnapshotFailedOnce();
            },
          ),
        );
      } catch {
        // Firebase init can throw when the web config is incomplete.
        warnSnapshotFailedOnce();
      }
    } else if (realtimeMenuCategoriesSSESupported()) {
      let fellBack = false;
      const startFallbackPolling = () => {
        if (!fellBack) {
          fellBack = true;
          stopPolling = startPolling();
        }
      };
      try {
        unsubscribers.push(
          subscribeRemoteMenuCategoriesSSE(
            (categories) => {
              void saveCategories(categories).then(handler);
            },
            // SSE failed (network/server down): degrade to the 2-second poll
            // so chef category changes are still picked up.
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
