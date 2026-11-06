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
  selectedCategory,
  isChef,
  onAddItem,
  onRequestDelete,
}: {
  compact: boolean;
  selectedCategory: MenuCategory | undefined;
  isChef: boolean;
  onAddItem: () => void;
  onRequestDelete: (categoryId: string) => void;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact }),
    [theme, compact],
  );

  const isAll = !selectedCategory || selectedCategory.id === ALL_CATEGORY_ID;
  const title = isAll
    ? strings.menu.allItems
    : (selectedCategory?.label ?? strings.menu.allItems);
  const showCategoryDelete =
    isChef &&
    selectedCategory !== undefined &&
    selectedCategory.id !== ALL_CATEGORY_ID &&
    selectedCategory.isDefault !== true;

  return (
    <View style={styles.sectionHeading} testID="category-heading">
      <View style={styles.headingLeft}>
        <Text style={styles.sectionEmoji}>{selectedCategory?.emoji}</Text>
        <Text numberOfLines={1} style={styles.sectionTitle}>
          {title}
        </Text>
      </View>

      <View style={styles.headingActions}>
        {showCategoryDelete && selectedCategory ? (
          <Pressable
            testID="category-heading-delete"
            accessibilityRole="button"
            accessibilityLabel={`${strings.menu.deleteItem} ${selectedCategory.label}`}
            hitSlop={theme.spacing.sm}
            style={({ pressed }) => [
              styles.headingDeleteButton,
              pressed && styles.pressed,
            ]}
            onPress={() => {
              onRequestDelete(selectedCategory.id);
            }}
          >
            <Feather
              name="trash-2"
              size={styles.headingDeleteIcon.fontSize}
              color={theme.colors.delete}
            />
          </Pressable>
        ) : null}

        {isChef ? (
          <Pressable
            testID="section-add-item"
            accessibilityRole="button"
            accessibilityLabel={strings.menu.addItemButton}
            style={({ pressed }) => [
              styles.addItemButton,
              pressed && styles.pressed,
            ]}
            onPress={onAddItem}
          >
            <Feather
              name="plus"
              size={styles.addItemIcon.fontSize}
              color={theme.colors.heading}
            />
            <Text style={styles.addItemLabel}>
              {strings.menu.addItemButton}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
