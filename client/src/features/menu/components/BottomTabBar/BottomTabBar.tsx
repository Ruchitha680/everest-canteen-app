import { useMemo } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ReceiptText,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';

import { AppText as Text } from '../../../../components/AppText/AppText';
import strings from '../../../../constants/strings.json';
import { useReducedMotion } from '../../../../hooks/useReducedMotion';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { MenuTab } from '../../types';
import { createStyles, getBottomTabBarMetrics } from './BottomTabBar.styles';

const TABS: { id: MenuTab; label: string; Icon: LucideIcon }[] = [
  { id: 'menu', label: strings.menu.navMenu, Icon: UtensilsCrossed },
  { id: 'orders', label: strings.menu.navOrders, Icon: ReceiptText },
  { id: 'tickets', label: strings.menu.navTickets, Icon: Ticket },
];

const MAX_VISIBLE_ORDERS_COUNT = 99;

interface BottomTabBarProps {
  activeTab: MenuTab | null;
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
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const visibleOrdersCount =
    ordersCount > MAX_VISIBLE_ORDERS_COUNT
      ? `${MAX_VISIBLE_ORDERS_COUNT}+`
      : String(ordersCount);
  const badgeLabel = strings.menu.navOrdersBadgeLabel.replace(
    '{count}',
    String(ordersCount),
  );

  const metrics = useMemo(
    () => getBottomTabBarMetrics(theme, width),
    [theme, width],
  );
  const styles = useMemo(
    () =>
      createStyles(theme, {
        bottomInset: insets.bottom,
        reducedMotion,
        metrics,
        gutter: responsive.gutter,
      }),
    [theme, insets.bottom, reducedMotion, metrics, responsive.gutter],
  );

  return (
    <View
      style={styles.bar}
      testID="bottom-tab-bar"
      role="navigation"
      aria-label={strings.menu.navAccessibilityLabel}
    >
      {TABS.map((tab) => {
        const active = tab.id === activeTab;
        const Icon = tab.Icon;
        const ariaCurrentProps = active
          ? ({ 'aria-current': 'page' } as { 'aria-current': 'page' })
          : {};

        return (
          <Pressable
            key={tab.id}
            testID={`tab-${tab.id}`}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{
              selected: active,
              disabled,
            }}
            {...ariaCurrentProps}
            onPress={!disabled ? () => onSelect(tab.id) : undefined}
            style={({ pressed }) => [
              styles.tab,
              disabled && styles.tabDisabled,
              pressed && !disabled && styles.tabPressed,
            ]}
          >
            <View
              testID={`tab-icon-${tab.id}`}
              style={[styles.iconWrap, active && styles.iconWrapActive]}
            >
              <Icon
                size={metrics.iconSize}
                color={active ? theme.colors.navActiveIcon : theme.colors.muted}
                strokeWidth={theme.dimensions.bottomTabBarIconStrokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {tab.id === 'orders' && ordersCount > 0 ? (
                <View
                  style={styles.ordersBadge}
                  testID="tab-orders-badge"
                  accessibilityLabel={badgeLabel}
                >
                  <Text style={styles.ordersBadgeText}>
                    {visibleOrdersCount}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              testID={`tab-label-${tab.id}`}
              numberOfLines={1}
              style={[
                styles.label,
                active && styles.labelActive,
                disabled && styles.labelDisabled,
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
