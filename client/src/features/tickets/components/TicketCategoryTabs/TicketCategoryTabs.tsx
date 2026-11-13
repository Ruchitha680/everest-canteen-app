import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import type { TicketCategory } from '../../types';
import { createStyles } from './TicketCategoryTabs.styles';

interface TicketCategoryTabsProps {
  categories: TicketCategory[];
  selectedId: string;
  onSelect: (categoryId: string) => void;
  isCompact?: boolean;
}

export function TicketCategoryTabs({
  categories,
  selectedId,
  onSelect,
  isCompact: _isCompact,
}: TicketCategoryTabsProps) {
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
    <View testID="category-filter-bar">
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {categories.map((category) => {
          const active = category.id === selectedId;
          return (
            <Pressable
              key={category.id}
              testID={`category-pill-${category.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onLayout={({ nativeEvent }) => {
                pillOffsets.current[category.id] = nativeEvent.layout.x;
              }}
              style={({ pressed }) => [
                styles.pill,
                active && styles.pillActive,
                pressed && styles.pillPressed,
              ]}
              onPress={() => {
                onSelect(category.id);
              }}
            >
              <Text style={styles.emoji}>{category.emoji}</Text>
              <Text style={[styles.label, active && styles.labelActive]}>
                {category.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
