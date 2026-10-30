import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuCategory } from '../../types';
import { createStyles } from './CategoryPill.styles';

interface CategoryPillProps {
  category: MenuCategory;
  active: boolean;
  onPress: (categoryId: string) => void;
}

export function CategoryPill({ category, active, onPress }: CategoryPillProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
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
  );
}
