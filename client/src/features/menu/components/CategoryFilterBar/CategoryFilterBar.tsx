import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuCategory } from '../../types';
import { ALL_CATEGORY_ID } from '../../data/menuData';
import { CategoryPill } from './CategoryPill';
import { createStyles } from './CategoryFilterBar.styles';

interface CategoryFilterBarProps {
  categories: MenuCategory[];
  selectedId: string;
  onSelect: (categoryId: string) => void;
  /** Chef-only: shows an inline "add category" affordance. */
  isChef?: boolean;
  onAddCategory?: () => void;
  /** Chef-only: delete a custom category (defaults are never deletable). */
  onDeleteCategory?: (categoryId: string) => void;
}

/** A custom (non-default, non-All) category the chef may delete. */
function isDeletable(category: MenuCategory): boolean {
  return category.id !== ALL_CATEGORY_ID && category.isDefault !== true;
}

export function CategoryFilterBar({
  categories,
  selectedId,
  onSelect,
  isChef = false,
  onAddCategory,
  onDeleteCategory,
}: CategoryFilterBarProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const scrollRef = useRef<ScrollView>(null);
  const pillOffsets = useRef<Record<string, number>>({});

  useEffect(() => {
    const x = pillOffsets.current[selectedId];
    if (x != null) {
      scrollRef.current?.scrollTo({ x: Math.max(0, x - 16), animated: true });
    }
  }, [selectedId]);

  return (
    <View testID="category-filter-bar">
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {categories.map((category) => (
          <View
            key={category.id}
            onLayout={({ nativeEvent }) => {
              pillOffsets.current[category.id] = nativeEvent.layout.x;
            }}
          >
            <CategoryPill
              category={category}
              active={category.id === selectedId}
              onPress={onSelect}
              onDelete={
                isChef && isDeletable(category)
                  ? () => onDeleteCategory?.(category.id)
                  : undefined
              }
            />
          </View>
        ))}
        {isChef ? (
          <Pressable
            testID="category-add"
            accessibilityRole="button"
            accessibilityLabel={strings.menu.addCategoryAccessibilityLabel}
            style={({ pressed }) => [
              styles.addButton,
              pressed && styles.addButtonPressed,
            ]}
            onPress={onAddCategory}
          >
            <Text style={styles.addIcon}>+</Text>
            <Text style={styles.addLabel}>{strings.menu.addCategory}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}
