import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { MenuCategory } from '../types';
import { logger } from '../../../utils/logger';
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
  logger.warn(
    'Menu categories realtime snapshot failed: showing the cached categories. ' +
      'Live category updates may be stale until the connection recovers.',
  );
}

export const REMOTE_POLL_INTERVAL_MS = 2000;

export const BASE_CATEGORIES: MenuCategory[] = MENU_CATEGORIES;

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

export function orderCategories(categories: MenuCategory[]): MenuCategory[] {
  if (categories.length === 0) {
    return [];
  }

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
  const trailingDefault = categories[trailingDefaultIndex]!;
  return [
    ...(all ? [all] : []),
    ...leadingDefaults,
    ...customs,
    ...tail,
    trailingDefault,
  ];
}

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

export async function saveCategories(
  categories: MenuCategory[],
): Promise<void> {
  try {
    const baseIds = new Set(BASE_CATEGORIES.map((category) => category.id));
    const custom = categories.filter((category) => !baseIds.has(category.id));
    await AsyncStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(custom));
  } catch (error) {
    logger.warn(
      `Category cache write failed for "${CATEGORIES_STORAGE_KEY}"`,
      error,
    );
  }
}

export async function syncCreatedCategory(
  category: MenuCategory,
): Promise<void> {
  await pushNewCategory(category);
}

export async function syncDeletedCategory(id: string): Promise<void> {
  await pushCategoryDelete(id);
}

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
              void Promise.all([saveCategories(categories), currentRaw]).then(
                ([, raw]) => {
                  if (JSON.stringify(categories) !== raw) {
                    handler();
                  }
                },
              );
            },
            () => {
              warnSnapshotFailedOnce();
            },
          ),
        );
      } catch {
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
          subscribeRemoteMenuCategoriesSSE((categories) => {
            void saveCategories(categories).then(handler);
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
