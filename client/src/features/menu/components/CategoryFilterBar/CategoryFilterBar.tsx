import { useEffect, useMemo, useRef } from 'react';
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
  const styles = useMemo(() => createStyles(theme), [theme]);
  const scrollRef = useRef<ScrollView>(null);
  const pillOffsets = useRef<Record<string, number>>({});

  useEffect(() => {
    const x = pillOffsets.current[selectedId];
    if (x != null) {
      scrollRef.current?.scrollTo({ x: Math.max(0, x - 16), animated: true });
    }
  }, [selectedId]);

  return (
    <View testID="category-filter-bar" style={styles.container}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        style={styles.scroll}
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
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
