import { Pressable, Text, View } from 'react-native';
import type { MenuTab } from '../../../types';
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
  ordersDot,
  ordersDotWarning,
  compact,
  topInset = 0,
  hasSearchBar = false,
}: {
  activeTab: MenuTab;
  onSelectTab?: (tab: MenuTab) => void;
  disabled: boolean;
  ordersDot: boolean;
  ordersDotWarning: boolean;
  compact: boolean;
  topInset?: number;
  hasSearchBar?: boolean;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, topInset, hasSearchBar }),
    [theme, compact, topInset, hasSearchBar],
  );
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
            {tab.id === 'orders' && ordersDot ? (
              <View
                style={[
                  styles.ordersDot,
                  ordersDotWarning && styles.ordersDotWarning,
                ]}
                testID="orders-dot"
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
