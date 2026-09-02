import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import type { ServiceStatus } from '../../types';
import { itemsForCategory } from '../../services/menuService';
import { DEFAULT_MAX_QUANTITY } from '../../data/menuData';
import { useCart } from '../../../cart/context/CartContext';
import { useMenuData } from '../../context/MenuDataContext';
import { CategoryFilterBar } from '../CategoryFilterBar/CategoryFilterBar';
import { MenuItemCard } from '../MenuItemCard/MenuItemCard';
import { EmptyCategoryState } from '../EmptyCategoryState/EmptyCategoryState';
import { PausedState } from '../PausedState/PausedState';
import { ItemFormModal, type ItemDraft } from '../ItemFormModal/ItemFormModal';
import { SearchInput } from '../SearchInput/SearchInput';
import { CenteredState } from '../CenteredState/CenteredState';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';
import { useMenuSearch } from '../../hooks/useMenuSearch';
import { createStyles } from './MenuScreen.styles';

interface MenuScreenProps {
  role: Role;
  isCompact: boolean;
}

export function MenuScreen({ role, isCompact }: MenuScreenProps) {
  const theme = useTheme();
  const bottomInset = useSafeAreaInsets().bottom;
  const styles = createStyles(theme, { compact: isCompact, bottomInset });
  const cart = useCart();

  const {
    items,
    categories,
    status,
    toggleItemAvailability,
    saveItem,
    deleteItem,
  } = useMenuData();

  const isChef = role === 'chef';

  const [selectedCategoryId, setSelectedCategoryId] = useState(
    categories[0]?.id ?? '',
  );
  const [formItem, setFormItem] = useState<'new' | null | string>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Tabs keep inactive screens attached (detachInactiveScreens: false) so
  // switching never re-layouts the item list. Dismiss modal overlays when the
  // screen loses focus so a form or confirmation dialog can't linger over
  // another tab. A blur listener (not useIsFocused) is used so tab switches
  // don't force a re-render of the whole list: with the overlays already
  // closed the dismiss setters are no-ops and React bails out.
  const navigation = useNavigation();

  useEffect(
    () =>
      navigation.addListener('blur', () => {
        setFormItem(null);
        setPendingDeleteId(null);
      }),
    [navigation],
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

  const visibleItems = useMemo(
    () => itemsForCategory(items, selectedCategoryId),
    [items, selectedCategoryId],
  );

  const { query, setQuery, results } = useMenuSearch(visibleItems);

  // Search applies within one category tab; switching tabs resets it.
  useEffect(() => {
    setQuery('');
  }, [selectedCategoryId, setQuery]);

  const selectedCategory = categories.find(
    (category) => category.id === selectedCategoryId,
  );

  // Paused replaces the whole browsing area for users; the chef keeps full
  // control so they can resume the service from the same screen.
  const showPaused = !isChef && status === ('paused' satisfies ServiceStatus);

  function handleSaveDraft(draft: ItemDraft): void {
    saveItem(draft, formItem === 'new' ? undefined : (formItem as string));
    setFormItem(null);
  }

  function confirmDelete(): void {
    if (pendingDeleteId === null) {
      return;
    }

    deleteItem(pendingDeleteId);
    setPendingDeleteId(null);
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={
          showPaused ? styles.pausedContent : styles.content
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={showPaused ? undefined : [0]}
      >
        {/* The filter bar must be a direct element child (never wrapped in
            a Fragment) so stickyHeaderIndices can pin only it — the item
            list below stays free to scroll. */}
        {showPaused ? (
          <PausedState />
        ) : (
          <View style={styles.filterBarSticky}>
            <SearchInput value={query} onChangeText={setQuery} />

            <CategoryFilterBar
              categories={categories}
              selectedId={selectedCategoryId}
              onSelect={setSelectedCategoryId}
            />
          </View>
        )}

        {!showPaused ? (
          <View style={styles.menuColumn}>
            <View style={styles.sectionHeading} testID="category-heading">
              <Text style={styles.sectionEmoji}>{selectedCategory?.emoji}</Text>

              <Text style={styles.sectionTitle}>{selectedCategory?.label}</Text>
            </View>

            {visibleItems.length === 0 ? (
              <EmptyCategoryState category={selectedCategory} />
            ) : results.length === 0 ? (
              <CenteredState
                emoji="🔍"
                message={strings.menu.searchNoResults}
                testID="search-empty-state"
              />
            ) : (
              <View style={styles.cardList}>
                {results.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    role={role}
                    quantity={cart.quantityOf(item.id)}
                    onIncrement={handleIncrement}
                    onDecrement={handleDecrement}
                    onEdit={handleEdit}
                    onHideToggle={handleHideToggle}
                    onDelete={handleDelete}
                  />
                ))}
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>

      {isChef ? (
        <Pressable
          testID="fab-add-item"
          accessibilityRole="button"
          accessibilityLabel={strings.menu.addItem}
          style={styles.fab}
          onPress={() => {
            setFormItem('new');
          }}
        >
          <Text style={styles.fabIcon}>+</Text>
        </Pressable>
      ) : null}

      <ItemFormModal
        visible={formItem !== null}
        categories={categories}
        items={items}
        defaultCategoryId={selectedCategoryId}
        item={editingItem}
        onSave={handleSaveDraft}
        onClose={() => {
          setFormItem(null);
        }}
      />

      <ConfirmDialog
        visible={pendingDeleteId !== null}
        onCancel={() => {
          setPendingDeleteId(null);
        }}
        onConfirm={confirmDelete}
        title={strings.menu.deleteConfirmTitle}
        body={strings.menu.deleteConfirmBody}
      />
    </View>
  );
}
