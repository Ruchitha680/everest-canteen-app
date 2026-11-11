import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Image } from 'react-native';
import { ALL_CATEGORY_ID, MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';
import type {
  ItemDraft,
  ItemSaveResult,
} from '../components/ItemFormModal/ItemFormModal';
import type { MenuCategory, MenuItem, ServiceStatus } from '../types';
import { logger } from '../../../utils/logger';
import {
  fetchAndCacheRemoteItems,
  isRemoteImageUrl,
  loadMenuItems,
  saveMenuItems,
  seedRemoteMenuIfFirstRun,
  subscribeToMenuItems,
  syncCreatedItem,
  syncDeletedItem,
  syncItemPhotoUpload,
  syncUpdatedItem,
} from '../services/menuStorage';
import {
  deleteMenuItemPhoto,
  preparedMenuImageFromUri,
} from '../services/menuImageApi';
import {
  BASE_CATEGORIES,
  fetchAndCacheRemoteCategories,
  loadCategories,
  makeCategory,
  mergeCategories,
  orderCategories,
  sameCategories,
  saveCategories,
  subscribeToCategories,
  syncCreatedCategory,
  syncDeletedCategory,
} from '../services/categoryStorage';
import {
  fetchAndCacheRemoteCanteenStatus,
  loadCanteenStatus,
  saveCanteenStatus,
  subscribeToCanteenStatus,
  syncCanteenStatusChange,
} from '../services/canteenStatusStorage';

export const STATUS_SAVE_LATENCY_MS = 500;

function valueIfFulfilled<T>(
  result: PromiseSettledResult<T>,
  label: string,
): T | null {
  if (result.status === 'fulfilled') {
    return result.value;
  }
  logger.warn(`[Menu] ${label} remote read failed:`, result.reason);
  return null;
}

export interface MenuDataContextValue {
  items: MenuItem[];
  categories: MenuCategory[];
  status: ServiceStatus;
  isMenuReady: boolean;
  refreshMenu: () => void;
  isSavingStatus: boolean;
  toggleStatus: () => void;
  toggleItemAvailability: (itemId: string) => void;
  saveItem: (
    draft: ItemDraft,
    existingItemId?: string,
  ) => Promise<ItemSaveResult>;
  deleteItem: (itemId: string) => void;
  addCategory: (label: string, emoji?: string) => void;
  deleteCategory: (categoryId: string) => boolean;
}

const MenuDataContext = createContext<MenuDataContextValue | undefined>(
  undefined,
);

export function MenuDataProvider({
  children,
  waitForSession = false,
}: {
  children: ReactNode;
  waitForSession?: boolean;
}) {
  const [items, setItems] = useState<MenuItem[]>(MENU_ITEMS);
  const [categories, setCategories] = useState<MenuCategory[]>(MENU_CATEGORIES);
  const [status, setStatus] = useState<ServiceStatus>('open');
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [hasRestored, setHasRestored] = useState(false);
  const [isMenuReady, setIsMenuReady] = useState(false);
  const [remoteRefresh, setRemoteRefresh] = useState(0);
  const pendingWritesRef = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const statusRef = useRef(status);
  statusRef.current = status;
  const isMenuReadyRef = useRef(isMenuReady);
  isMenuReadyRef.current = isMenuReady;

  function hasPendingWrites(): boolean {
    return pendingWritesRef.current > 0;
  }

  function trackWrite<T>(work: Promise<T>): Promise<T> {
    pendingWritesRef.current += 1;
    return work.finally(() => {
      pendingWritesRef.current -= 1;
    });
  }

  function trackWriteVoid(work: Promise<unknown>): void {
    void trackWrite(work);
  }

  const refreshMenu = useCallback(() => {
    if (hasRestored && !waitForSession && isMenuReadyRef.current) {
      setRemoteRefresh((current) => current + 1);
    }
  }, [hasRestored, waitForSession]);

  useEffect(() => {
    let cancelled = false;

    const localMenu = loadMenuItems().then((stored) => {
      if (!cancelled && stored) {
        setItems(stored);
      }
    });
    const localStatus = loadCanteenStatus().then((stored) => {
      if (!cancelled && stored) {
        setStatus(stored);
      }
    });
    const localCategories = loadCategories().then((stored) => {
      if (!cancelled && stored && stored.length > 0) {
        categoriesRef.current = stored;
        setCategories(stored);
      }
    });

    void (async () => {
      await Promise.allSettled([localMenu, localStatus, localCategories]);
      if (cancelled) {
        return;
      }
      setHasRestored(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasRestored || waitForSession) {
      return undefined;
    }
    let cancelled = false;
    setIsMenuReady(false);
    const remoteReads = Promise.allSettled([
      (async () => {
        await seedRemoteMenuIfFirstRun(MENU_ITEMS);
        return fetchAndCacheRemoteItems();
      })(),
      fetchAndCacheRemoteCanteenStatus(),
      fetchAndCacheRemoteCategories(),
    ]);

    void remoteReads.then(([remoteItems, remoteStatus, remoteCategories]) => {
      if (cancelled) {
        return;
      }

      const itemsResult = valueIfFulfilled(remoteItems, 'menu items');
      if (itemsResult !== null && !hasPendingWrites()) {
        setItems(itemsResult.length > 0 ? itemsResult : MENU_ITEMS);
      }

      const statusResult = valueIfFulfilled(remoteStatus, 'canteen status');
      if (statusResult) {
        setStatus(statusResult);
      }

      const categoriesResult = valueIfFulfilled(
        remoteCategories,
        'menu categories',
      );
      if (categoriesResult && !hasPendingWrites()) {
        categoriesRef.current = categoriesResult;
        setCategories(categoriesResult);
      }

      setIsMenuReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [hasRestored, waitForSession, remoteRefresh]);

  useEffect(() => {
    if (!hasRestored) {
      return;
    }
    void saveMenuItems(items);
  }, [items, hasRestored]);

  const prefetchedImageUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const item of items) {
      const uri = item.imageUrl;
      if (isRemoteImageUrl(uri) && !prefetchedImageUrlsRef.current.has(uri)) {
        prefetchedImageUrlsRef.current.add(uri);
        void Promise.resolve(Image.prefetch(uri)).catch(() => undefined);
      }
    }
  }, [items]);

  useEffect(() => {
    if (!hasRestored) {
      return;
    }
    void saveCategories(categories);
  }, [categories, hasRestored]);

  useEffect(() => {
    const unsubscribe = subscribeToMenuItems(() => {
      void loadMenuItems().then((stored) => {
        if (stored && !hasPendingWrites()) {
          itemsRef.current = stored;
          setItems(stored);
        }
      });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToCanteenStatus(() => {
      void loadCanteenStatus().then((stored) => {
        if (stored && !hasPendingWrites()) {
          statusRef.current = stored;
          setStatus(stored);
        }
      });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToCategories(() => {
      void loadCategories().then((stored) => {
        if (stored && !hasPendingWrites()) {
          const merged = mergeCategories(BASE_CATEGORIES, stored);
          if (!sameCategories(merged, categoriesRef.current)) {
            categoriesRef.current = merged;
            setCategories(merged);
          }
        }
      });
    });
    return unsubscribe;
  }, []);

  function toggleItemAvailability(itemId: string): void {
    const target = itemsRef.current.find((item) => item.id === itemId);
    if (!target) {
      return;
    }
    const nextAvailable = !target.isAvailable;
    const nextItems = itemsRef.current.map((item) =>
      item.id === itemId ? { ...item, isAvailable: nextAvailable } : item,
    );
    itemsRef.current = nextItems;
    setItems(nextItems);
    trackWriteVoid(syncUpdatedItem(itemId, { isAvailable: nextAvailable }));
  }

  function saveItem(
    draft: ItemDraft,
    existingItemId?: string,
  ): Promise<ItemSaveResult> {
    const { imagePreviewUri, removeImage, ...fields } = draft;
    const pendingPhoto = imagePreviewUri
      ? preparedMenuImageFromUri(imagePreviewUri)
      : null;
    const nothingToUpload = (itemId: string): ItemSaveResult => ({
      itemId,
      photoUrl: null,
      photoError: null,
    });

    if (existingItemId === undefined) {
      const created: MenuItem = {
        id: `custom-${Date.now()}`,
        ...fields,
        imageUrl: pendingPhoto?.uri ?? null,
        isAvailable: true,
      };
      setItems((current) => {
        const next = [...current, created];
        itemsRef.current = next;
        return next;
      });
      return (async () => {
        const pushed = await trackWrite(
          syncCreatedItem({ ...created, imageUrl: null }),
        );
        if (!pendingPhoto || !pushed) {
          return nothingToUpload(created.id);
        }
        const upload = await trackWrite(
          syncItemPhotoUpload(created.id, pendingPhoto),
        );
        if (upload.error) {
          await rollbackCreatedItem(created.id);
          return {
            itemId: undefined,
            photoUrl: null,
            photoError: upload.error,
          };
        }
        applyImageUrl(created.id, upload.imageUrl);
        return {
          itemId: created.id,
          photoUrl: upload.imageUrl,
          photoError: upload.error,
        };
      })();
    }

    const previousImageUrl =
      itemsRef.current.find((item) => item.id === existingItemId)?.imageUrl ??
      null;

    setItems((current) => {
      const next = current.map((item) =>
        item.id === existingItemId
          ? {
              ...item,
              ...fields,
              imageUrl: pendingPhoto?.uri ?? item.imageUrl,
            }
          : item,
      );
      itemsRef.current = next;
      return next;
    });

    if (!pendingPhoto) {
      if (removeImage) {
        applyImageUrl(existingItemId, null);
        trackWriteVoid(deleteMenuItemPhoto(existingItemId));
        return Promise.resolve(nothingToUpload(existingItemId));
      }
      trackWriteVoid(syncUpdatedItem(existingItemId, fields));
      return Promise.resolve(nothingToUpload(existingItemId));
    }
    return (async () => {
      await trackWrite(syncUpdatedItem(existingItemId, fields));
      const upload = await trackWrite(
        syncItemPhotoUpload(existingItemId, pendingPhoto),
      );
      applyImageUrl(existingItemId, upload.imageUrl ?? previousImageUrl);
      return {
        itemId: existingItemId,
        photoUrl: upload.imageUrl,
        photoError: upload.error,
      };
    })();
  }

  function applyImageUrl(itemId: string, imageUrl: string | null): void {
    setItems((current) => {
      const next = current.map((item) =>
        item.id === itemId ? { ...item, imageUrl } : item,
      );
      itemsRef.current = next;
      return next;
    });
  }

  function deleteItem(itemId: string): void {
    removeItemLocally(itemId);
    trackWriteVoid(syncDeletedItem(itemId));
  }

  function removeItemLocally(itemId: string): void {
    setItems((current) => {
      const next = current.filter((item) => item.id !== itemId);
      itemsRef.current = next;
      return next;
    });
  }

  async function rollbackCreatedItem(itemId: string): Promise<void> {
    removeItemLocally(itemId);
    await trackWrite(
      (async () => {
        await deleteMenuItemPhoto(itemId);
        await syncDeletedItem(itemId);
      })(),
    );
  }

  function addCategory(label: string, emoji?: string): void {
    const created = makeCategory(label, emoji);
    const next = orderCategories([...categoriesRef.current, created]);
    categoriesRef.current = next;
    setCategories(next);
    trackWriteVoid(syncCreatedCategory(created));
  }

  function deleteCategory(categoryId: string): boolean {
    const category = categoriesRef.current.find((c) => c.id === categoryId);
    if (!category || category.isDefault || category.id === ALL_CATEGORY_ID) {
      return false;
    }

    if (itemsRef.current.some((item) => item.categoryId === categoryId)) {
      return false;
    }
    const next = categoriesRef.current.filter((c) => c.id !== categoryId);
    categoriesRef.current = next;
    setCategories(next);
    trackWriteVoid(syncDeletedCategory(categoryId));
    return true;
  }

  function toggleStatus(): void {
    if (isSavingStatus) {
      return;
    }
    setIsSavingStatus(true);
    setTimeout(() => {
      const next: ServiceStatus =
        statusRef.current === 'open' ? 'paused' : 'open';
      statusRef.current = next;
      setStatus(next);
      setIsSavingStatus(false);
      void saveCanteenStatus(next);
      void syncCanteenStatusChange(next);
    }, STATUS_SAVE_LATENCY_MS);
  }

  const value = useMemo(
    () => ({
      items,
      categories,
      status,
      isMenuReady,
      refreshMenu,
      isSavingStatus,
      toggleStatus,
      toggleItemAvailability,
      saveItem,
      deleteItem,
      addCategory,
      deleteCategory,
    }),
    [items, categories, status, isMenuReady, refreshMenu, isSavingStatus],
  );

  return (
    <MenuDataContext.Provider value={value}>
      {children}
    </MenuDataContext.Provider>
  );
}

export function useMenuData(): MenuDataContextValue {
  const context = useContext(MenuDataContext);
  if (!context) {
    throw new Error('useMenuData must be used within a MenuDataProvider');
  }
  return context;
}
