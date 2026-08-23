import { Pressable, Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuTab } from '../../types';
import { createStyles } from './BottomTabBar.styles';

const TABS: { id: MenuTab; label: string; emoji: string }[] = [
  { id: 'menu', label: strings.menu.navMenu, emoji: '🍽️' },
  { id: 'orders', label: strings.menu.navOrders, emoji: '🧾' },
  { id: 'tickets', label: strings.menu.navTickets, emoji: '🎟️' },
];

interface BottomTabBarProps {
  activeTab: MenuTab;
  onSelect: (tab: MenuTab) => void;
}

/** Mobile-only bottom navigation shared by both roles (spec 006). */
export function BottomTabBar({ activeTab, onSelect }: BottomTabBarProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.bar} testID="bottom-tab-bar">
      {TABS.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            testID={`tab-${tab.id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={onSelect ? () => onSelect(tab.id) : undefined}
            style={[styles.tab, active && styles.tabActive]}
          >
            <Text style={styles.emoji}>{tab.emoji}</Text>
            <Text style={[styles.label, active && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
