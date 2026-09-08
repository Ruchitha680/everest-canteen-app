import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import type { ServiceStatus } from '../../types';
import { itemsForCategory } from '../../services/menuService';
import { DEFAULT_MAX_QUANTITY } from '../../data/menuData';
import { ALL_CATEGORY_ID } from '../../data/menuData';
import { useCart } from '../../../cart/context/CartContext';
import { useMenuData } from '../../context/MenuDataContext';
import { CategoryFilterBar } from '../CategoryFilterBar/CategoryFilterBar';
import { MenuItemCard } from '../MenuItemCard/MenuItemCard';
import { EmptyCategoryState } from '../EmptyCategoryState/EmptyCategoryState';
import { PausedState } from '../PausedState/PausedState';
import { ItemFormModal, type ItemDraft } from '../ItemFormModal/ItemFormModal';
import { AddCategoryModal } from '../AddCategoryModal/AddCategoryModal';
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
  const { width: windowWidth } = useWindowDimensions();

  const fabRight = useMemo(() => {
    const { menuCardMaxWidth, avatarSize } = theme.dimensions;
    const gap = theme.spacing.xl;
    // Centered content column; on narrow windows the column spans full width.
    const columnRight =
      windowWidth > menuCardMaxWidth
        ? (windowWidth + menuCardMaxWidth) / 2
        : windowWidth;
    // Menu cards sit one padding step inside the column; gap keeps the + clear.
    const cardsRight = columnRight - gap;
    const fabLeft = cardsRight + gap + theme.spacing.sm + theme.spacing.md;
    const desiredInset = windowWidth - (fabLeft + avatarSize);
    return Math.max(gap, desiredInset);
  }, [theme, windowWidth]);

  const {
    items,
    categories,
    status,
    toggleItemAvailability,
    saveItem,
    deleteItem,
    addCategory,
    deleteCategory,
  } = useMenuData();

  const isChef = role === 'chef';

  // Users get a floating View Cart button whenever their cart has items; it
  // stays pinned while the menu scrolls. Chefs have no cart checkout flow.
  const showCartButton = !isChef && cart.hasItems;

  // Slide the View Cart button in from below when the cart gains its first
  // item and slide it back out when the cart empties. The button is kept
  // mounted while it animates out so the exit transition is visible, then
  // unmounted (mounted=false). Values are driven on the native driver.
  const [cartButtonMounted, setCartButtonMounted] = useState(showCartButton);
  const cartSlide = useRef(new Animated.Value(showCartButton ? 0 : 1)).current;
  const cartOpac = useRef(new Animated.Value(showCartButton ? 1 : 0)).current;
  const cartButtonHeight = useRef(0);

  useEffect(() => {
    cartSlide.stopAnimation();
    cartOpac.stopAnimation();

    if (showCartButton) {
      setCartButtonMounted(true);
      Animated.parallel([
        Animated.timing(cartSlide, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(cartOpac, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (cartButtonMounted) {
      Animated.parallel([
        Animated.timing(cartSlide, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(cartOpac, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(() => setCartButtonMounted(false));
    }
  }, [showCartButton, cartButtonMounted, cartSlide, cartOpac]);

  const [selectedCategoryId, setSelectedCategoryId] = useState(
    categories[0]?.id ?? '',
  );

  const scrollRef = useRef<ScrollView>(null);

  // Reset scroll position to the top whenever the user switches categories
  // so the new category's items are always visible from the start.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [selectedCategoryId]);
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

  // Tabs keep inactive screens attached (detachInactiveScreens: false) so
  // switching never re-layouts the item list. Dismiss modal overlays when the
  // screen loses focus so a form or confirmation dialog can't linger over
  // another tab. A blur listener (not useIsFocused) is used so tab switches
  // don't force a re-render of the whole list: with the overlays already
  // closed the dismiss setters are no-ops and React bails out.
  const navigation = useNavigation();
  const router = useRouter();

  useEffect(
    () =>
      navigation.addListener('blur', () => {
        setFormItem(null);
        setPendingDeleteId(null);
        setShowAddCategory(false);
        setAddCategoryLabels([]);
        setPendingDeleteCategoryId(null);
        setBlockedCategoryId(null);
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
    () => itemsForCategory(items, selectedCategoryId, role),
    [items, selectedCategoryId, role],
  );

  const { query, setQuery, results } = useMenuSearch(visibleItems);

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

  /** Opens the delete confirmation or a targeted notice for non-empty ones. */
  function requestDeleteCategory(categoryId: string): void {
    if (items.some((item) => item.categoryId === categoryId)) {
      setBlockedCategoryId(categoryId);
      return;
    }
    setPendingDeleteCategoryId(categoryId);
  }

  function confirmDeleteCategory(): void {
    if (pendingDeleteCategoryId === null) {
      return;
    }
    if (selectedCategoryId === pendingDeleteCategoryId) {
      setSelectedCategoryId(ALL_CATEGORY_ID);
    }
    deleteCategory(pendingDeleteCategoryId);
    setPendingDeleteCategoryId(null);
  }

  function openAddCategory(): void {
    setAddCategoryLabels(categories.map((category) => category.label));
    setShowAddCategory(true);
  }

  function handleAddCategory(label: string, emoji?: string): void {
    addCategory(label, emoji);
    setAddCategoryLabels([]);
    setShowAddCategory(false);
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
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
              isChef={isChef}
              onAddCategory={openAddCategory}
            />
          </View>
        )}

        {!showPaused ? (
          <View style={styles.menuColumn}>
            <View style={styles.sectionHeading} testID="category-heading">
              <Text style={styles.sectionEmoji}>{selectedCategory?.emoji}</Text>

              <Text numberOfLines={1} style={styles.sectionTitle}>
                {selectedCategory?.label}
              </Text>
              {isChef &&
              selectedCategory &&
              selectedCategory.id !== ALL_CATEGORY_ID &&
              selectedCategory.isDefault !== true ? (
                <Pressable
                  testID="category-heading-delete"
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${selectedCategory.label}`}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.headingDeleteButton,
                    pressed && styles.headingDeletePressed,
                  ]}
                  onPress={() => {
                    requestDeleteCategory(selectedCategory.id);
                  }}
                >
                  <Feather
                    name="trash-2"
                    size={styles.headingDeleteIcon.fontSize}
                    color={theme.colors.delete}
                  />
                  <Text style={styles.headingDeleteLabel}>
                    {strings.menu.deleteItem}
                  </Text>
                </Pressable>
              ) : null}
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
          style={[styles.fab, { right: fabRight }]}
          onPress={() => {
            setFormItem('new');
          }}
        >
          <Text style={styles.fabIcon}>+</Text>
        </Pressable>
      ) : null}

      {cartButtonMounted ? (
        <Animated.View
          testID="view-cart-anim"
          pointerEvents={showCartButton ? 'auto' : 'none'}
          style={{
            transform: [
              {
                translateY: cartSlide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, cartButtonHeight.current || 64],
                }),
              },
            ],
            opacity: cartOpac,
          }}
          onLayout={(e) => {
            cartButtonHeight.current = e.nativeEvent.layout.height;
          }}
        >
          <Pressable
            testID="view-cart-button"
            accessibilityRole="button"
            accessibilityLabel={strings.cart.viewCart}
            style={styles.cartButton}
            onPress={() => {
              router.navigate(`/orders?role=${role}&tab=ongoing`);
            }}
          >
            <Feather
              name="shopping-cart"
              size={16}
              color={styles.cartButtonIcon.color}
            />
            <Text style={styles.cartButtonLabel}>{strings.cart.viewCart}</Text>
          </Pressable>
        </Animated.View>
      ) : null}

      <ItemFormModal
        visible={formItem !== null}
        categories={categories}
        items={items}
        defaultCategoryId={selectedCategoryId}
        item={editingItem}
        isEdit={formItem !== 'new' && formItem !== null}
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

      <AddCategoryModal
        visible={showAddCategory}
        existingLabels={addCategoryLabels}
        onSave={handleAddCategory}
        onClose={() => {
          setAddCategoryLabels([]);
          setShowAddCategory(false);
        }}
      />

      <ConfirmDialog
        visible={pendingDeleteCategoryId !== null}
        onCancel={() => {
          setPendingDeleteCategoryId(null);
        }}
        onConfirm={confirmDeleteCategory}
        title={strings.menu.deleteCategoryTitle}
        body={strings.menu.deleteCategoryBody}
      />

      <ConfirmDialog
        visible={blockedCategoryId !== null}
        variant="info"
        hideCancel
        confirmLabel={strings.menu.confirm}
        onCancel={() => {
          setBlockedCategoryId(null);
        }}
        onConfirm={() => {
          setBlockedCategoryId(null);
        }}
        title={strings.menu.categoryHasItemsTitle}
        body={strings.menu.categoryHasItemsBody}
      />
    </View>
  );
}
