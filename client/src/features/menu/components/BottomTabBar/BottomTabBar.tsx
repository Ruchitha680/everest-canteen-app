import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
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
  ordersCount?: number;
  disabled?: boolean;
}

export function BottomTabBar({
  activeTab,
  onSelect,
  ordersCount = 0,
  disabled = false,
}: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, insets.bottom, responsive.gutter),
    [theme, insets.bottom, responsive.gutter],
  );

  return (
    <View style={styles.bar} testID="bottom-tab-bar">
      {TABS.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            testID={`tab-${tab.id}`}
            accessibilityRole="tab"
            accessibilityState={{
              selected: active,
              disabled,
            }}
            onPress={!disabled ? () => onSelect(tab.id) : undefined}
            style={[styles.tab, disabled && styles.tabDisabled]}
          >
            <View
              testID={`tab-icon-${tab.id}`}
              style={[styles.emojiWrap, active && styles.emojiWrapActive]}
            >
              <Text style={styles.emoji}>{tab.emoji}</Text>
              {tab.id === 'orders' && ordersCount > 0 ? (
                <View style={styles.ordersBadge} testID="tab-orders-badge">
                  <Text style={styles.ordersBadgeText}>{ordersCount}</Text>
                </View>
              ) : null}
            </View>
            <Text
              testID={`tab-label-${tab.id}`}
              style={[styles.label, disabled && styles.labelDisabled]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
