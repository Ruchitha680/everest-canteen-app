import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';
import type { ItemDraft } from '../components/ItemFormModal/ItemFormModal';
import type { MenuCategory, MenuItem, ServiceStatus } from '../types';
import {
  fetchAndCacheRemoteItems,
  loadMenuItems,
  saveMenuItems,
  seedRemoteMenuIfFirstRun,
  subscribeToMenuItems,
  syncCreatedItem,
  syncDeletedItem,
  syncUpdatedItem,
} from '../services/menuStorage';
import {
  fetchAndCacheRemoteCanteenStatus,
  loadCanteenStatus,
  saveCanteenStatus,
  subscribeToCanteenStatus,
  syncCanteenStatusChange,
} from '../services/canteenStatusStorage';

/**
 * Simulated backend latency for status saves so the pill shows its SAVING
 * moment; the real persistence (cache + shared store) happens right after.
 */
export const STATUS_SAVE_LATENCY_MS = 500;

export interface MenuDataContextValue {
  items: MenuItem[];
  categories: MenuCategory[];
  status: ServiceStatus;
  isSavingStatus: boolean;
  toggleStatus: () => void;
  toggleItemAvailability: (itemId: string) => void;
  saveItem: (draft: ItemDraft, existingItemId?: string) => void;
  deleteItem: (itemId: string) => void;
}

const MenuDataContext = createContext<MenuDataContextValue | undefined>(
  undefined,
);

export function MenuDataProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<MenuItem[]>(MENU_ITEMS);
  const [status, setStatus] = useState<ServiceStatus>('open');
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [hasRestored, setHasRestored] = useState(false);
  /** Set once the chef edits anything locally; blocks stale remote overwrites. */
  const dirtyRef = useRef(false);
  // Latest-committed snapshots so rapid taps read fresh state instead of a
  // stale render closure (see toggleItemAvailability / toggleStatus).
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const statusRef = useRef(status);
  statusRef.current = status;

  // Restore persisted state once on mount: local cache first for instant
  // paint, then the shared store (spec 007). Until restore resolves, saves
  // are held back so the seed never overwrites the stored copy.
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

      // Bootstrap the shared store from the seed on its very first run,
      // then adopt the shared list as authoritative (unless the chef
      // already changed something during this launch).
      await seedRemoteMenuIfFirstRun(MENU_ITEMS);
      const remote = await fetchAndCacheRemoteItems();
      if (!cancelled && remote !== null && !dirtyRef.current) {
        setItems(remote.length > 0 ? remote : MENU_ITEMS);
      }

      // The shared Open/Paused decision wins once it is reachable.
      const remoteStatus = await fetchAndCacheRemoteCanteenStatus();
      if (!cancelled && remoteStatus) {
        setStatus(remoteStatus);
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

  // Live-follow writes made elsewhere: another web tab (storage events) or
  // the shared API poll — every open view shows the same list without a
  // manual reload.
  useEffect(() => {
    const unsubscribe = subscribeToMenuItems(() => {
      void loadMenuItems().then((stored) => {
        // A local chef change makes this session authoritative: ignore stale
        // remote snapshots so an in-flight Firestore read can't revert an
        // optimistic hide/show toggle.
        if (stored && !dirtyRef.current) {
          itemsRef.current = stored;
          setItems(stored);
        }
      });
    });
    return unsubscribe;
  }, []);

  // Same live-follow for the chef's Open/Paused decision, so users land on
  // the paused screen without reloading.
  useEffect(() => {
    const unsubscribe = subscribeToCanteenStatus(() => {
      void loadCanteenStatus().then((stored) => {
        if (stored && !dirtyRef.current) {
          statusRef.current = stored;
          setStatus(stored);
        }
      });
    });
    return unsubscribe;
  }, []);

  function toggleItemAvailability(itemId: string): void {
    // Read from itemsRef, not the render closure: rapid Hide/Show taps must
    // each see the previous tap's outcome even before React re-renders.
    const target = itemsRef.current.find((item) => item.id === itemId);
    if (!target) {
      return;
    }
    const nextAvailable = !target.isAvailable;
    const nextItems = itemsRef.current.map((item) =>
      item.id === itemId ? { ...item, isAvailable: nextAvailable } : item,
    );
    dirtyRef.current = true;
    itemsRef.current = nextItems;
    setItems(nextItems);
    void syncUpdatedItem(itemId, { isAvailable: nextAvailable });
  }

  function saveItem(draft: ItemDraft, existingItemId?: string): void {
    dirtyRef.current = true;
    if (existingItemId === undefined) {
      const created: MenuItem = {
        id: `custom-${Date.now()}`,
        categoryId: draft.categoryId,
        name: draft.name,
        description: draft.description,
        price: draft.price,
        imageUrl: null,
        isAvailable: true,
        minQuantity: draft.minQuantity,
        maxQuantity: draft.maxQuantity,
      };
      setItems((current) => {
        const next = [...current, created];
        itemsRef.current = next;
        return next;
      });
      void syncCreatedItem(created);
      return;
    }
    setItems((current) => {
      const next = current.map((item) =>
        item.id === existingItemId ? { ...item, ...draft } : item,
      );
      itemsRef.current = next;
      return next;
    });
    void syncUpdatedItem(existingItemId, draft);
  }

  function deleteItem(itemId: string): void {
    dirtyRef.current = true;
    setItems((current) => {
      const next = current.filter((item) => item.id !== itemId);
      itemsRef.current = next;
      return next;
    });
    void syncDeletedItem(itemId);
  }

  // Short SAVING beat for the pill, then persist the flip: local cache
  // immediately, shared store fire-and-forget (offline tolerance SC-004).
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
      categories: MENU_CATEGORIES,
      status,
      isSavingStatus,
      toggleStatus,
      toggleItemAvailability,
      saveItem,
      deleteItem,
    }),
    [items, status, isSavingStatus],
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
