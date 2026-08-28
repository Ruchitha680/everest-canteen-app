import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';

import strings from '../../../../constants/strings.json';
import {
  useActiveColorScheme,
  useTheme,
} from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import type { ServiceStatus } from '../../types';
import { itemsForCategory } from '../../services/menuService';
import { useCart } from '../../../cart/context/CartContext';
import { useHasUnavailableInCart } from '../../../cart/hooks/useHasUnavailableInCart';
import { useMenuData } from '../../context/MenuDataContext';
import { useTicketsData } from '../../../tickets/context/TicketsDataContext';
import { AppHeader } from '../AppHeader/AppHeader';
import { CategoryFilterBar } from '../CategoryFilterBar/CategoryFilterBar';
import { MenuItemCard } from '../MenuItemCard/MenuItemCard';
import { EmptyCategoryState } from '../EmptyCategoryState/EmptyCategoryState';
import { PausedState } from '../PausedState/PausedState';
import { BottomTabBar } from '../BottomTabBar/BottomTabBar';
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
  const styles = createStyles(theme, { compact: isCompact });
  const cart = useCart();
  const hasUnavailable = useHasUnavailableInCart();
  const colorScheme = useActiveColorScheme();
  const {
    items,
    categories,
    status,
    isSavingStatus,
    toggleStatus,
    toggleItemAvailability,
    saveItem,
    deleteItem,
  } = useMenuData();
  const isChef = role === 'chef';
  const { chefHasUnseenTickets } = useTicketsData();

  const [selectedCategoryId, setSelectedCategoryId] = useState(
    categories[0]?.id ?? '',
  );
  const [formItem, setFormItem] = useState<'new' | null | string>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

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

  function handleTabSelect(tab: 'menu' | 'orders' | 'tickets'): void {
    if (tab === 'menu') {
      return;
    }
    router.push(`/${tab}`);
  }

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
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <AppHeader
        role={role}
        isCompact={isCompact}
        activeTab="menu"
        onSelectTab={handleTabSelect}
        ordersDot={cart.hasItems}
        ordersDotWarning={hasUnavailable}
        ticketsDot={isChef && chefHasUnseenTickets}
        status={isChef ? status : undefined}
        isSavingStatus={isChef ? isSavingStatus : false}
        onToggleStatus={toggleStatus}
      />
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
                    onIncrement={() => {
                      cart.increment(item.id, item.minQuantity ?? undefined);
                    }}
                    onDecrement={() => {
                      cart.decrement(item.id, item.minQuantity ?? undefined);
                    }}
                    onEdit={() => {
                      setFormItem(item.id);
                    }}
                    onHideToggle={() => {
                      toggleItemAvailability(item.id);
                    }}
                    onDelete={() => {
                      setPendingDeleteId(item.id);
                    }}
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
      {isCompact ? (
        <View style={styles.tabBar}>
          <BottomTabBar
            activeTab="menu"
            onSelect={(tab) => {
              handleTabSelect(tab as 'menu' | 'orders' | 'tickets');
            }}
            ordersDot={cart.hasItems}
            ordersDotWarning={hasUnavailable}
            ticketsDot={isChef && chefHasUnseenTickets}
          />
        </View>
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
