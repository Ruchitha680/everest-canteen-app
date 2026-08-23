import { Pressable, ScrollView, Text, View } from 'react-native';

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
  isCompact = false,
}: TicketCategoryTabsProps) {
  const theme = useTheme();
  const styles = createStyles(theme, { compact: isCompact });

  return (
    <View testID="category-filter-bar">
      <ScrollView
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
