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
  onRequestDelete,
}: {
  compact: boolean;
  bottomInset: number;
  selectedCategory: MenuCategory | undefined;
  isChef: boolean;
  onRequestDelete: (categoryId: string) => void;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, bottomInset }),
    [theme, compact, bottomInset],
  );

  return (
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
          accessibilityLabel={`${strings.menu.deleteItem} ${selectedCategory.label}`}
          hitSlop={10}
          style={({ pressed }) => [
            styles.headingDeleteButton,
            pressed && styles.headingDeletePressed,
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
          <Text style={styles.headingDeleteLabel}>
            {strings.menu.deleteItem}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
