import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import {
  peekCachedDisplayName,
  subscribeProfileDisplay,
} from '../../../profile/services/profileDisplayCache';
import { useProfile } from '../../../profile/hooks/useProfile';
import { deriveInitial } from '../../../profile/services/profileService';
import type { MenuTab, ServiceStatus } from '../../types';
import { StatusToggle } from '../StatusToggle/StatusToggle';
import { createStyles } from './AppHeader.styles';

const NAV_TABS: { id: MenuTab; label: string }[] = [
  { id: 'menu', label: strings.menu.navMenu },
  { id: 'orders', label: strings.menu.navOrders },
  { id: 'tickets', label: strings.menu.navTickets },
];

interface AppHeaderProps {
  role: Role;
  isCompact?: boolean;
  activeTab?: MenuTab;
  onSelectTab?: (tab: MenuTab) => void;
  ordersDot?: boolean;
  ordersDotWarning?: boolean;
  ticketsDot?: boolean;
  status?: ServiceStatus;
  isSavingStatus?: boolean;
  onToggleStatus?: () => void;
}

/**
 * Shared role-aware header: greeting + subtitle, desktop nav pills, chef-only
 * status slot, amber avatar. Users never receive a status toggle (spec 006).
 */
export function AppHeader({
  role,
  isCompact,
  activeTab = 'menu',
  onSelectTab,
  ordersDot = false,
  ordersDotWarning = false,
  ticketsDot = false,
  status,
  isSavingStatus = false,
  onToggleStatus,
}: AppHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme, {
    compact: isCompact ?? false,
    topInset: insets.top,
  });
  const router = useRouter();
  const { state } = useProfile(role);
  const isChef = role === 'chef';
  // Header mirrors the Profile circle: first character of the signed-in
  // name. The display cache makes edits made on the Profile screen reflect
  // here instantly; the hook's own fetch covers a cold app start.
  const [cachedName, setCachedName] = useState(peekCachedDisplayName());
  useEffect(() => subscribeProfileDisplay(setCachedName), []);
  const displayName =
    cachedName ?? (state.status === 'ready' ? state.profile.displayName : null);
  const avatarInitial = displayName
    ? deriveInitial(displayName, role)
    : isChef
      ? 'C'
      : 'U';

  const greetingName = displayName ?? (isChef ? 'Chef' : 'User');
  const greetingText = strings.profile.greetingTemplate.replace(
    '{name}',
    greetingName,
  );

  return (
    <View style={styles.header} testID="app-header">
      <View style={[styles.row, styles.maxWidth]}>
        <View style={styles.greetingBlock}>
          <Text style={styles.greeting}>{greetingText}</Text>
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
                  {tab.id === 'orders' && ordersDot ? (
                    <View
                      style={[
                        styles.ordersDot,
                        ordersDotWarning && styles.ordersDotWarning,
                      ]}
                      testID="orders-dot"
                    />
                  ) : null}
                  {tab.id === 'tickets' && ticketsDot ? (
                    <View style={styles.ordersDot} testID="tickets-dot" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {isChef && status ? (
          <StatusToggle
            status={status}
            isSaving={isSavingStatus}
            onToggle={onToggleStatus ?? (() => {})}
          />
        ) : null}
        <Pressable
          style={styles.avatar}
          testID="header-profile-avatar"
          accessibilityRole="button"
          accessibilityLabel={strings.profile.avatarAccessibilityLabel}
          onPress={() => router.push(`/profile?role=${role}`)}
        >
          <Text style={styles.avatarInitial}>{avatarInitial}</Text>
        </Pressable>
      </View>
    </View>
  );
}
