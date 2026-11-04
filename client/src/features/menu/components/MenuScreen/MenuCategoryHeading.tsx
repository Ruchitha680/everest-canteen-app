import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { ALL_CATEGORY_ID } from '../../data/menuData';
import type { MenuCategory } from '../../types';
import { createStyles } from './MenuCategoryHeading.styles';

export function MenuCategoryHeading({
  compact,
  bottomInset,
  selectedCategory,
  isChef,
  onAddItem,
  onRequestDelete,
}: {
  compact: boolean;
  bottomInset: number;
  selectedCategory: MenuCategory | undefined;
  isChef: boolean;
  onAddItem: () => void;
  onRequestDelete: (categoryId: string) => void;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, bottomInset }),
    [theme, compact, bottomInset],
  );
  const title =
    selectedCategory?.id === ALL_CATEGORY_ID
      ? strings.menu.allItems
      : selectedCategory?.label;
  const showDelete =
    isChef &&
    selectedCategory !== undefined &&
    selectedCategory.id !== ALL_CATEGORY_ID &&
    selectedCategory.isDefault !== true;

  return (
    <View style={styles.sectionHeading} testID="category-heading">
      <Text style={styles.sectionEmoji}>{selectedCategory?.emoji}</Text>

      <Text numberOfLines={1} style={styles.sectionTitle}>
        {title}
      </Text>
      {isChef ? (
        <View style={styles.headingActions}>
          {showDelete && selectedCategory ? (
            <Pressable
              testID="category-heading-delete"
              accessibilityRole="button"
              accessibilityLabel={`${strings.menu.deleteItem} ${selectedCategory.label}`}
              hitSlop={8}
              style={({ pressed }) => [
                styles.headingActionButton,
                styles.headingDeleteButton,
                pressed && styles.headingButtonPressed,
              ]}
              onPress={() => {
                onRequestDelete(selectedCategory.id);
              }}
            >
              <Feather
                name="trash-2"
                size={styles.headingActionIcon.fontSize}
                color={theme.colors.delete}
              />
              <Text numberOfLines={1} style={styles.headingDeleteLabel}>
                {strings.menu.deleteItem}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="category-heading-add"
            accessibilityRole="button"
            accessibilityLabel={strings.menu.addItemAction}
            hitSlop={8}
            style={({ pressed }) => [
              styles.headingActionButton,
              styles.headingAddButton,
              pressed && styles.headingButtonPressed,
            ]}
            onPress={onAddItem}
          >
            <Feather
              name="plus"
              size={styles.headingActionIcon.fontSize}
              color={theme.colors.onPrimary}
            />
            <Text numberOfLines={1} style={styles.headingAddLabel}>
              {strings.menu.addItemAction}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
