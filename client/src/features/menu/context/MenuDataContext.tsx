import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';
import type { ItemDraft } from '../components/ItemFormModal/ItemFormModal';
import type { MenuCategory, MenuItem, ServiceStatus } from '../types';

/** Simulated backend latency for status saves (no real API in this phase). */
export const STATUS_SAVE_LATENCY_MS = 500;

interface MenuDataContextValue {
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
  const [items, setItems] = useState(MENU_ITEMS);
  const [status, setStatus] = useState<ServiceStatus>('open');
  const [isSavingStatus, setIsSavingStatus] = useState(false);

  function toggleItemAvailability(itemId: string): void {
    setItems((current) =>
      current.map((item) =>
        item.id === itemId ? { ...item, isAvailable: !item.isAvailable } : item,
      ),
    );
  }

  function saveItem(draft: ItemDraft, existingItemId?: string): void {
    setItems((current) => {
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
        };
        return [...current, created];
      }
      return current.map((item) =>
        item.id === existingItemId ? { ...item, ...draft } : item,
      );
    });
  }

  function deleteItem(itemId: string): void {
    setItems((current) => current.filter((item) => item.id !== itemId));
  }

  // Simulated persistence: flip to the new state after a short delay so the
  // pill can show its SAVING moment before settling on the next state.
  function toggleStatus(): void {
    if (isSavingStatus) {
      return;
    }
    setIsSavingStatus(true);
    setTimeout(() => {
      setStatus((current) => (current === 'open' ? 'paused' : 'open'));
      setIsSavingStatus(false);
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
