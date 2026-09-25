import { useCallback, useEffect, useRef, useState } from 'react';

import { ALL_CATEGORY_ID, DEFAULT_MAX_QUANTITY } from '../data/menuData';
import type { ItemDraft } from '../components/ItemFormModal/ItemFormModal';
import { useCart } from '../../cart/context/CartContext';
import type { MenuCategory, MenuItem } from '../types';

export interface MenuManagementOptions {
  items: MenuItem[];
  categories: MenuCategory[];
  toggleItemAvailability: (itemId: string) => void;
  saveItem: (draft: ItemDraft, existingItemId?: string) => void;
  deleteItem: (itemId: string) => void;
  addCategory: (label: string, emoji?: string) => void;
  deleteCategory: (categoryId: string) => boolean;
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

/**
 * Owns the chef's menu-editing state: the item form target, the item/category
 * delete confirmations, the add-category popup and its duplicate-label
 * snapshot. Also keeps the user's cart in step with edited minimums.
 */
export function useMenuManagement({
  items,
  categories,
  toggleItemAvailability,
  saveItem,
  deleteItem,
  addCategory,
  deleteCategory,
  selectedCategoryId,
  onSelectCategory,
}: MenuManagementOptions) {
  const cart = useCart();
  const [formItem, setFormItem] = useState<'new' | null | string>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  // Label snapshot captured when the Add popup opens, so the just-created
  // name is never treated as its own "already exists" duplicate while the
  // modal is still closing.
  const [addCategoryLabels, setAddCategoryLabels] = useState<string[]>([]);
  const [pendingDeleteCategoryId, setPendingDeleteCategoryId] = useState<
    string | null
  >(null);
  const [blockedCategoryId, setBlockedCategoryId] = useState<string | null>(
    null,
  );

  // Latest-snapshot refs keep the list card handlers referentially stable so
  // memoized cards skip re-renders until their own data actually changes.
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const cartRef = useRef(cart);
  cartRef.current = cart;

  const menuDataRef = useRef({ toggleItemAvailability });
  menuDataRef.current = { toggleItemAvailability };

  const handleIncrement = useCallback((itemId: string) => {
    const item = itemsRef.current.find((i) => i.id === itemId);

    cartRef.current.increment(
      itemId,
      item?.minQuantity ?? undefined,
      item?.maxQuantity ?? DEFAULT_MAX_QUANTITY,
    );
  }, []);

  const handleDecrement = useCallback((itemId: string) => {
    const min = itemsRef.current.find(
      (item) => item.id === itemId,
    )?.minQuantity;

    cartRef.current.decrement(itemId, min ?? undefined);
  }, []);

  const handleEdit = useCallback((itemId: string) => {
    setFormItem(itemId);
  }, []);

  const handleHideToggle = useCallback((itemId: string) => {
    menuDataRef.current.toggleItemAvailability(itemId);
  }, []);

  const handleDelete = useCallback((itemId: string) => {
    setPendingDeleteId(itemId);
  }, []);

  // When the chef edits minQuantity for any item, bump the user's cart
  // quantity up to the new floor so the stepper never shows a value below
  // the current minimum.
  const prevItemsRef = useRef(items);

  useEffect(() => {
    const prev = prevItemsRef.current;
    prevItemsRef.current = items;

    const mins: Record<string, number> = {};

    for (const item of items) {
      const prevItem = prev.find((p) => p.id === item.id);

      if (
        item.minQuantity != null &&
        item.minQuantity > 1 &&
        (prevItem == null || item.minQuantity !== prevItem.minQuantity)
      ) {
        mins[item.id] = item.minQuantity;
      }
    }

    if (Object.keys(mins).length > 0) {
      cart.adjustMinQuantities(mins);
    }
  }, [items, cart]);

  const editingItem =
    formItem === 'new' || formItem === null
      ? null
      : (items.find((item) => item.id === formItem) ?? null);

  const openNewItem = useCallback(() => {
    setFormItem('new');
  }, []);

  const closeForm = useCallback(() => {
    setFormItem(null);
  }, []);

  const handleSaveDraft = useCallback(
    (draft: ItemDraft) => {
      saveItem(draft, formItem === 'new' ? undefined : (formItem as string));
      setFormItem(null);
    },
    [formItem, saveItem],
  );

  const confirmDelete = useCallback(() => {
    if (pendingDeleteId === null) {
      return;
    }

    deleteItem(pendingDeleteId);
    setPendingDeleteId(null);
  }, [deleteItem, pendingDeleteId]);

  const cancelDeleteItem = useCallback(() => {
    setPendingDeleteId(null);
  }, []);

  /** Opens the delete confirmation or a targeted notice for non-empty ones. */
  const requestDeleteCategory = useCallback(
    (categoryId: string) => {
      if (items.some((item) => item.categoryId === categoryId)) {
        setBlockedCategoryId(categoryId);
        return;
      }
      setPendingDeleteCategoryId(categoryId);
    },
    [items],
  );

  const confirmDeleteCategory = useCallback(() => {
    if (pendingDeleteCategoryId === null) {
      return;
    }
    if (selectedCategoryId === pendingDeleteCategoryId) {
      onSelectCategory(ALL_CATEGORY_ID);
    }
    deleteCategory(pendingDeleteCategoryId);
    setPendingDeleteCategoryId(null);
  }, [
    deleteCategory,
    onSelectCategory,
    pendingDeleteCategoryId,
    selectedCategoryId,
  ]);

  const cancelDeleteCategory = useCallback(() => {
    setPendingDeleteCategoryId(null);
  }, []);

  const openAddCategory = useCallback(() => {
    setAddCategoryLabels(categories.map((category) => category.label));
    setShowAddCategory(true);
  }, [categories]);

  const handleAddCategory = useCallback(
    (label: string, emoji?: string) => {
      addCategory(label, emoji);
      setAddCategoryLabels([]);
      setShowAddCategory(false);
    },
    [addCategory],
  );

  const closeAddCategory = useCallback(() => {
    setAddCategoryLabels([]);
    setShowAddCategory(false);
  }, []);

  const dismissBlockedCategory = useCallback(() => {
    setBlockedCategoryId(null);
  }, []);

  const dismissOverlays = useCallback(() => {
    setFormItem(null);
    setPendingDeleteId(null);
    setShowAddCategory(false);
    setAddCategoryLabels([]);
    setPendingDeleteCategoryId(null);
    setBlockedCategoryId(null);
  }, []);

  return {
    formItem,
    editingItem,
    openNewItem,
    handleEdit,
    handleSaveDraft,
    closeForm,
    pendingDeleteId,
    handleDelete,
    confirmDelete,
    cancelDeleteItem,
    showAddCategory,
    addCategoryLabels,
    openAddCategory,
    handleAddCategory,
    closeAddCategory,
    pendingDeleteCategoryId,
    requestDeleteCategory,
    confirmDeleteCategory,
    cancelDeleteCategory,
    blockedCategoryId,
    dismissBlockedCategory,
    handleIncrement,
    handleDecrement,
    handleHideToggle,
    dismissOverlays,
  };
}
