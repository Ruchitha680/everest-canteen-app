import { AppText as Text } from '../../../../../components/AppText/AppText';
import { Pressable, View } from 'react-native';
import type { MenuTab } from '../../../types';
import { formatOrdersCount } from '../../../../../constants/orders';
import strings from '../../../../../constants/strings.json';
import { useTheme } from '../../../../../theme/ThemeProvider';
import { useMemo } from 'react';
import { createStyles } from '../AppHeader.styles';

const NAV_TABS: { id: MenuTab; label: string }[] = [
  { id: 'menu', label: strings.menu.navMenu },
  { id: 'orders', label: strings.menu.navOrders },
  { id: 'tickets', label: strings.menu.navTickets },
];

export function HeaderNav({
  activeTab,
  onSelectTab,
  disabled,
  compact,
  ordersCount = 0,
  topInset = 0,
}: {
  activeTab: MenuTab;
  onSelectTab?: (tab: MenuTab) => void;
  disabled: boolean;
  compact: boolean;
  ordersCount?: number;
  topInset?: number;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, topInset }),
    [theme, compact, topInset],
  );
  const visibleOrdersCount = formatOrdersCount(ordersCount);
  return (
    <View style={styles.navRow} testID="desktop-nav">
      {NAV_TABS.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            testID={`nav-${tab.id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled }}
            style={[
              styles.navPill,
              active && styles.navPillActive,
              disabled && styles.navPillDisabled,
            ]}
            onPress={
              onSelectTab && !active && !disabled
                ? () => onSelectTab(tab.id)
                : undefined
            }
          >
            <Text
              style={[
                styles.navLabel,
                active && styles.navLabelActive,
                disabled && styles.navLabelDisabled,
              ]}
            >
              {tab.label}
            </Text>

            {tab.id === 'orders' && ordersCount > 0 ? (
              <View
                style={styles.ordersBadge}
                testID="nav-orders-badge"
                accessibilityLabel={strings.menu.navOrdersBadgeLabel.replace(
                  '{count}',
                  String(ordersCount),
                )}
              >
                <Text numberOfLines={1} style={styles.ordersBadgeText}>
                  {visibleOrdersCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
