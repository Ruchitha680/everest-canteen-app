import { Pressable, Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import type { MenuTab } from '../../../menu/types';
import { createStyles } from './TicketsHeader.styles';

const NAV_TABS: { id: MenuTab; label: string }[] = [
  { id: 'menu', label: strings.menu.navMenu },
  { id: 'orders', label: strings.menu.navOrders },
  { id: 'tickets', label: strings.menu.navTickets },
];

interface TicketsHeaderProps {
  role: Role;
  isCompact: boolean;
  activeTab?: MenuTab;
  onSelectTab?: (tab: MenuTab) => void;
}

/**
 * Tickets-only header (Figma pass): full-width white bar with the large
 * greeting on the left and nav pills plus avatar aligned right, matching
 * spec proportions without touching the shared menu header.
 */
export function TicketsHeader({
  role,
  isCompact,
  activeTab = 'tickets',
  onSelectTab,
}: TicketsHeaderProps) {
  const theme = useTheme();
  const styles = createStyles(theme, { compact: isCompact });
  const isChef = role === 'chef';

  return (
    <View style={styles.header} testID="app-header">
      <View style={styles.row}>
        <View style={styles.greetingBlock}>
          <Text style={styles.greeting}>
            {isChef
              ? strings.menu.chefGreetingTitle
              : strings.menu.userGreetingTitle}
          </Text>
          <Text style={styles.subtitle}>
            {isChef
              ? strings.menu.chefGreetingSubtitle
              : strings.menu.userGreetingSubtitle}
          </Text>
        </View>
        {!isCompact ? (
          <View style={styles.navRow} testID="desktop-nav">
            {NAV_TABS.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <Pressable
                  key={tab.id}
                  testID={`nav-${tab.id}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[styles.navPill, active && styles.navPillActive]}
                  onPress={
                    onSelectTab && !active
                      ? () => onSelectTab(tab.id)
                      : undefined
                  }
                >
                  <Text
                    style={[styles.navLabel, active && styles.navLabelActive]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <View style={styles.avatar}>
          <Text style={styles.avatarInitial}>{isChef ? 'C' : 'U'}</Text>
        </View>
      </View>
    </View>
  );
}
