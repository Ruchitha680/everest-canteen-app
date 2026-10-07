import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { motion } from '../../../../theme/motion';
import type { Role } from '../../../auth/types';
import type { MenuItem, ServiceStatus } from '../../types';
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

const keyExtractor = (item: MenuItem) => item.id;

export function MenuScreen({ role, isCompact }: MenuScreenProps) {
  const theme = useTheme();
  const bottomInset = useSafeAreaInsets().bottom;
  const cart = useCart();
  const { width: windowWidth } = useWindowDimensions();

  const isChef = role === 'chef';
  const showCartButton = !isChef && cart.hasItems;
  const styles = useMemo(
    () =>
      createStyles(theme, {
        compact: isCompact,
        bottomInset,
        hasCartBar: !isChef,
      }),
    [theme, isCompact, bottomInset, isChef],
  );

  const fabRight = useMemo(() => {
    const { menuCardMaxWidth, avatarSize } = theme.dimensions;
    const gap = theme.spacing.xl;
    const columnRight =
      windowWidth > menuCardMaxWidth
        ? (windowWidth + menuCardMaxWidth) / 2
        : windowWidth;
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

  const viewCart = useViewCartButtonAnimation(showCartButton);

  const [selectedCategoryId, setSelectedCategoryId] = useState(
    categories[0]?.id ?? '',
  );

  const scrollRef = useRef<FlatList<MenuItem>>(null);

  useEffect(() => {
    scrollRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [selectedCategoryId]);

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

  useEffect(
    () =>
      navigation.addListener('focus', () => {
        scrollRef.current?.scrollToOffset({ offset: 0, animated: false });
      }),
    [navigation, scrollRef],
  );

  const visibleItems = useMemo(
    () => itemsForCategory(items, selectedCategoryId, role),
    [items, selectedCategoryId, role],
  );

  const { query, setQuery, results } = useMenuSearch(visibleItems);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.id === selectedCategoryId),
    [categories, selectedCategoryId],
  );

  const showPaused = !isChef && status === ('paused' satisfies ServiceStatus);

  const renderItem = ({ item }: { item: MenuItem }) => (
    <View style={styles.listItem}>
      <MenuItemCard
        item={item}
        role={role}
        quantity={cart.quantityOf(item.id)}
        onIncrement={handleIncrement}
        onDecrement={handleDecrement}
        onEdit={handleEdit}
        onHideToggle={handleHideToggle}
        onDelete={handleDelete}
      />
    </View>
  );

  const listHeader = (
    <View style={styles.listHeader}>
      <MenuCategoryHeading
        compact={isCompact}
        bottomInset={bottomInset}
        selectedCategory={selectedCategory}
        isChef={isChef}
        onRequestDelete={requestDeleteCategory}
      />
    </View>
  );

  const listEmpty =
    visibleItems.length === 0 ? (
      <EmptyCategoryState category={selectedCategory} />
    ) : (
      <CenteredState
        emoji="🔍"
        message={strings.menu.searchNoResults}
        testID="search-empty-state"
      />
    );

  return (
    <View style={styles.screen}>
      {showPaused ? (
        <View style={styles.pausedContent}>
          <PausedState />
        </View>
      ) : (
        <>
          <View style={styles.filterBarShell}>
            <View style={styles.filterBar}>
              <SearchInput value={query} onChangeText={setQuery} />

              <CategoryFilterBar
                categories={categories}
                selectedId={selectedCategoryId}
                onSelect={setSelectedCategoryId}
                isChef={isChef}
                onAddCategory={openAddCategory}
              />
            </View>
          </View>

          <Animated.View
            key={selectedCategoryId}
            style={styles.scroll}
            entering={FadeIn.duration(motion.transition.crossFade.enter)}
          >
            <FlatList
              ref={scrollRef}
              style={styles.scroll}
              contentContainerStyle={styles.content}
              data={results}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              ListHeaderComponent={listHeader}
              ListEmptyComponent={listEmpty}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            />
          </Animated.View>
        </>
      )}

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
          progress={viewCart.progress}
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
