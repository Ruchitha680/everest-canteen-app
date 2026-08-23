import { ScrollView, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuCategory } from '../../types';
import { CategoryPill } from './CategoryPill';
import { createStyles } from './CategoryFilterBar.styles';

interface CategoryFilterBarProps {
  categories: MenuCategory[];
  selectedId: string;
  onSelect: (categoryId: string) => void;
}

export function CategoryFilterBar({
  categories,
  selectedId,
  onSelect,
}: CategoryFilterBarProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View testID="category-filter-bar">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {categories.map((category) => (
          <CategoryPill
            key={category.id}
            category={category}
            active={category.id === selectedId}
            onPress={onSelect}
          />
        ))}
      </ScrollView>
    </View>
  );
}
