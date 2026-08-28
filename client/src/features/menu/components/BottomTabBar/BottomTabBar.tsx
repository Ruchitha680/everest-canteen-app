import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  ordersDot?: boolean;
  ordersDotWarning?: boolean;
  ticketsDot?: boolean;
}

/** Mobile-only bottom navigation shared by both roles (spec 006). */
export function BottomTabBar({
  activeTab,
  onSelect,
  ordersDot = false,
  ordersDotWarning = false,
  ticketsDot = false,
}: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme, insets.bottom);

  return (
    <View style={styles.bar} testID="bottom-tab-bar">
      {TABS.map((tab) => {
        const active = tab.id === activeTab;
        const showOrdersDot = tab.id === 'orders' && ordersDot;
        const showTicketsDot = tab.id === 'tickets' && ticketsDot;
        return (
          <Pressable
            key={tab.id}
            testID={`tab-${tab.id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={onSelect ? () => onSelect(tab.id) : undefined}
            style={[styles.tab, active && styles.tabActive]}
          >
            <View style={styles.emojiWrap}>
              <Text style={styles.emoji}>{tab.emoji}</Text>
              {showOrdersDot ? (
                <View
                  style={[
                    styles.ordersDot,
                    ordersDotWarning && styles.ordersDotWarning,
                  ]}
                  testID="orders-dot"
                />
              ) : null}
              {showTicketsDot ? (
                <View style={styles.ordersDot} testID="tickets-dot" />
              ) : null}
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
