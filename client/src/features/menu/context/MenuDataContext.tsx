import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ALL_CATEGORY_ID, MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';
import type {
  ItemDraft,
  ItemSaveResult,
} from '../components/ItemFormModal/ItemFormModal';
import type { MenuCategory, MenuItem, ServiceStatus } from '../types';
import {
  fetchAndCacheRemoteItems,
  loadMenuItems,
  saveMenuItems,
  seedRemoteMenuIfFirstRun,
  subscribeToMenuItems,
  syncCreatedItem,
  syncDeletedItem,
  syncItemPhotoUpload,
  syncUpdatedItem,
} from '../services/menuStorage';
import { preparedMenuImageFromUri } from '../services/menuImageApi';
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

export interface MenuDataContextValue {
  items: MenuItem[];
  categories: MenuCategory[];
  status: ServiceStatus;
  isMenuReady: boolean;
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

export function MenuDataProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<MenuItem[]>(MENU_ITEMS);
  const [categories, setCategories] = useState<MenuCategory[]>(MENU_CATEGORIES);
  const [status, setStatus] = useState<ServiceStatus>('open');
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [hasRestored, setHasRestored] = useState(false);
  const [isMenuReady, setIsMenuReady] = useState(false);
  // Counts local writes still in flight. Realtime updates are suppressed while
  // this is non-zero so the echo of our own optimistic edit cannot land
  // mid-write and clobber it, but they resume as soon as the round trip
  // settles -- including the chef's own photo upload coming back from the
  // server. A plain boolean here used to latch on the first edit and deafen
  // this client to every later remote change until a reload.
  const pendingWritesRef = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const statusRef = useRef(status);
  statusRef.current = status;

  function hasPendingWrites(): boolean {
    return pendingWritesRef.current > 0;
  }

  /**
   * Runs a local write with realtime updates held off until it settles, so an
   * echo arriving mid-write cannot overwrite the optimistic state. The counter
   * is a count rather than a flag because two writes can overlap -- a photo
   * upload after a field patch, for instance -- and the guard must only lift
   * once the last of them lands.
   */
  function trackWrite<T>(work: Promise<T>): Promise<T> {
    pendingWritesRef.current += 1;
    return work.finally(() => {
      pendingWritesRef.current -= 1;
    });
  }

  /** Fire-and-forget write; still tracked so the guard lifts when it lands. */
  function trackWriteVoid(work: Promise<unknown>): void {
    void trackWrite(work);
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await loadMenuItems();
      if (cancelled) {
        return;
      }
      if (stored) {
        setItems(stored);
      }
      setHasRestored(true);

      const storedStatus = await loadCanteenStatus();
      if (!cancelled && storedStatus) {
        setStatus(storedStatus);
      }

      const storedCategories = await loadCategories();
      if (!cancelled && storedCategories && storedCategories.length > 0) {
        categoriesRef.current = storedCategories;
        setCategories(storedCategories);
      }

      await seedRemoteMenuIfFirstRun(MENU_ITEMS);
      const remote = await fetchAndCacheRemoteItems();
      if (!cancelled && remote !== null && !hasPendingWrites()) {
        setItems(remote.length > 0 ? remote : MENU_ITEMS);
      }

      const remoteStatus = await fetchAndCacheRemoteCanteenStatus();
      if (!cancelled && remoteStatus) {
        setStatus(remoteStatus);
      }

      const remoteCategories = await fetchAndCacheRemoteCategories();
      if (!cancelled && remoteCategories && !hasPendingWrites()) {
        categoriesRef.current = remoteCategories;
        setCategories(remoteCategories);
      }

      if (!cancelled) {
        setIsMenuReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasRestored) {
      return;
    }
    void saveMenuItems(items);
  }, [items, hasRestored]);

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
    // The photo keys describe *how* to change the photo, not fields of the
    // item, so they are kept out of both the stored item and the PATCH body.
    const { imagePreviewUri, ...fields } = draft;
    const pendingPhoto = imagePreviewUri
      ? preparedMenuImageFromUri(imagePreviewUri)
      : null;
    const nothingToUpload: ItemSaveResult = {
      photoUrl: null,
      photoError: null,
    };

    if (existingItemId === undefined) {
      const created: MenuItem = {
        id: `custom-${Date.now()}`,
        ...fields,
        // Show the local photo immediately so the grid never flashes empty
        // while the create and the upload are in flight. This is a display
        // value only: the create below is sent without it, because a local URI
        // is dead on every other device and must never be stored.
        imageUrl: pendingPhoto?.uri ?? null,
        isAvailable: true,
      };
      setItems((current) => {
        const next = [...current, created];
        itemsRef.current = next;
        return next;
      });
      return (async () => {
        // The item reaches the server with no photo; the upload endpoint owns
        // `imageUrl` from here. Sending the preview instead would persist a
        // link that only works in this tab, and a failed upload would leave it
        // behind permanently.
        const pushed = await trackWrite(
          syncCreatedItem({ ...created, imageUrl: null }),
        );
        // The upload endpoint resolves the item, so it only makes sense once
        // the create landed. A create that never landed leaves the photo as a
        // purely local one, which is also what a sync-disabled app shows.
        if (!pendingPhoto || !pushed) {
          return nothingToUpload;
        }
        // Unlike the unsynced case, the server now knows this item, so a failed
        // upload must not leave a `file://` URI as its permanent image.
        const upload = await trackWrite(
          syncItemPhotoUpload(created.id, pendingPhoto),
        );
        applyImageUrl(created.id, upload.imageUrl);
        return { photoUrl: upload.imageUrl, photoError: upload.error };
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
      trackWriteVoid(syncUpdatedItem(existingItemId, fields));
      return Promise.resolve(nothingToUpload);
    }
    return (async () => {
      // Both halves are tracked: the field patch and the photo upload are
      // separate round trips, and realtime updates must stay suppressed until
      // the upload has resolved the item's `imageUrl` on the server.
      await trackWrite(syncUpdatedItem(existingItemId, fields));
      const upload = await trackWrite(
        syncItemPhotoUpload(existingItemId, pendingPhoto),
      );
      // A rejected upload must not leave a `file://` URI behind as the
      // item's permanent image, so the previous photo is restored.
      applyImageUrl(existingItemId, upload.imageUrl ?? previousImageUrl);
      return { photoUrl: upload.imageUrl, photoError: upload.error };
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
    setItems((current) => {
      const next = current.filter((item) => item.id !== itemId);
      itemsRef.current = next;
      return next;
    });
    trackWriteVoid(syncDeletedItem(itemId));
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
      isSavingStatus,
      toggleStatus,
      toggleItemAvailability,
      saveItem,
      deleteItem,
      addCategory,
      deleteCategory,
    }),
    [items, categories, status, isMenuReady, isSavingStatus],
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
