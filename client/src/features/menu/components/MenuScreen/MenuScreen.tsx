import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import type { ServiceStatus } from '../../types';
import { itemsForCategory } from '../../services/menuService';
import { useCart } from '../../../cart/context/CartContext';
import { useMenuData } from '../../context/MenuDataContext';
import { CategoryFilterBar } from '../CategoryFilterBar/CategoryFilterBar';
import { MenuItemCard } from '../MenuItemCard/MenuItemCard';
import { EmptyCategoryState } from '../EmptyCategoryState/EmptyCategoryState';
import { PausedState } from '../PausedState/PausedState';
import { ItemFormModal } from '../ItemFormModal/ItemFormModal';
import { AddCategoryModal } from '../AddCategoryModal/AddCategoryModal';
import { SearchInput } from '../SearchInput/SearchInput';
import { CenteredState } from '../CenteredState/CenteredState';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';
import { useMenuSearch } from '../../hooks/useMenuSearch';
import { useMenuManagement } from '../../hooks/useMenuManagement';
import { useViewCartButtonAnimation } from '../../hooks/useViewCartButtonAnimation';
import { ChefFab } from './ChefFab';
import { MenuCategoryHeading } from './MenuCategoryHeading';
import { ViewCartButton } from './ViewCartButton';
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

  const viewCart = useViewCartButtonAnimation(showCartButton);

  const [selectedCategoryId, setSelectedCategoryId] = useState(
    categories[0]?.id ?? '',
  );

  const scrollRef = useRef<ScrollView>(null);

  // Reset scroll position to the top whenever the user switches categories
  // so the new category's items are always visible from the start.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [selectedCategoryId]);

  // Tabs keep inactive screens attached (detachInactiveScreens: false) so
  // switching never re-layouts the item list. Dismiss modal overlays when the
  // screen loses focus so a form or confirmation dialog can't linger over
  // another tab. A blur listener (not useIsFocused) is used so tab switches
  // don't force a re-render of the whole list: with the overlays already
  // closed the dismiss setters are no-ops and React bails out.
  const navigation = useNavigation();
  const router = useRouter();

  const {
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
  } = useMenuManagement({
    items,
    categories,
    toggleItemAvailability,
    saveItem,
    deleteItem,
    addCategory,
    deleteCategory,
    selectedCategoryId,
    onSelectCategory: setSelectedCategoryId,
  });

  useEffect(
    () => navigation.addListener('blur', dismissOverlays),
    [navigation, dismissOverlays],
  );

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
            <MenuCategoryHeading
              compact={isCompact}
              bottomInset={bottomInset}
              selectedCategory={selectedCategory}
              isChef={isChef}
              onRequestDelete={requestDeleteCategory}
            />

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
        <ChefFab
          compact={isCompact}
          bottomInset={bottomInset}
          right={fabRight}
          onPress={openNewItem}
        />
      ) : null}

      {viewCart.mounted ? (
        <ViewCartButton
          compact={isCompact}
          bottomInset={bottomInset}
          show={showCartButton}
          translateY={viewCart.translateY}
          opacity={viewCart.opacity}
          heightRef={viewCart.heightRef}
          onPress={() => {
            router.navigate(`/orders?role=${role}&tab=ongoing`);
          }}
        />
      ) : null}

      <ItemFormModal
        visible={formItem !== null}
        categories={categories}
        items={items}
        defaultCategoryId={selectedCategoryId}
        item={editingItem}
        isEdit={formItem !== 'new' && formItem !== null}
        onSave={handleSaveDraft}
        onClose={closeForm}
      />

      <ConfirmDialog
        visible={pendingDeleteId !== null}
        onCancel={cancelDeleteItem}
        onConfirm={confirmDelete}
        title={strings.menu.deleteConfirmTitle}
        body={strings.menu.deleteConfirmBody}
      />

      <AddCategoryModal
        visible={showAddCategory}
        existingLabels={addCategoryLabels}
        onSave={handleAddCategory}
        onClose={closeAddCategory}
      />

      <ConfirmDialog
        visible={pendingDeleteCategoryId !== null}
        onCancel={cancelDeleteCategory}
        onConfirm={confirmDeleteCategory}
        title={strings.menu.deleteCategoryTitle}
        body={strings.menu.deleteCategoryBody}
      />

      <ConfirmDialog
        visible={blockedCategoryId !== null}
        variant="info"
        hideCancel
        confirmLabel={strings.menu.confirm}
        onCancel={dismissBlockedCategory}
        onConfirm={dismissBlockedCategory}
        title={strings.menu.categoryHasItemsTitle}
        body={strings.menu.categoryHasItemsBody}
      />
    </View>
  );
}
