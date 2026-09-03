import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuCategory } from '../../types';
import { createStyles } from './CategoryPill.styles';

interface CategoryPillProps {
  category: MenuCategory;
  active: boolean;
  onPress: (categoryId: string) => void;
  /** When provided (chef, custom/deletable category), renders a delete button. */
  onDelete?: (categoryId: string) => void;
}

export function CategoryPill({
  category,
  active,
  onPress,
  onDelete,
}: CategoryPillProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.wrap}>
      <Pressable
        testID={`category-pill-${category.id}`}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.pill,
          active && styles.pillActive,
          pressed && styles.pillPressed,
        ]}
        onPress={() => {
          onPress(category.id);
        }}
      >
        <Text style={styles.emoji}>{category.emoji}</Text>
        <Text style={[styles.label, active && styles.labelActive]}>
          {category.label}
        </Text>
      </Pressable>
      {onDelete ? (
        <Pressable
          testID={`category-delete-${category.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${category.label}`}
          hitSlop={6}
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && styles.deletePressed,
          ]}
          onPress={() => {
            onDelete(category.id);
          }}
        >
          <Feather
            name="x"
            size={styles.deleteIcon.fontSize}
            color={theme.colors.delete}
          />
        </Pressable>
      ) : null}
    </View>
  );
}
