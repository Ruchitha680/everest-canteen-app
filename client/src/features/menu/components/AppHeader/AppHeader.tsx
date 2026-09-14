import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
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

// Mirrors AppSelect: rapid taps on the avatar must push /profile once. The
// window is deliberately wide because on a slow device the first push can take
// several hundred ms to cover the header, so a second tap during that gap must
// not stack another profile screen. The latch is re-armed on return (see
// handleProfileAvatarPress), so a fast return + tap is never swallowed.
const DUPLICATE_PRESS_WINDOW_MS = 800;

/**
 * Pulsing opacity shared by both header skeleton shapes. Mirrors the timing in
 * SkeletonImage so the loading look is consistent app-wide.
 */
function useSkeletonPulse() {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return pulse;
}

/**
 * Neutral pulsing placeholder for the header name + avatar shown only while
 * the real profile is still resolving and no cached name exists yet. Reuses
 * the same opacity-pulse animation as SkeletonImage so the loading shape never
 * shows a hardcoded "Hi, User"/"U".
 */
function HeaderSkeleton({ compact }: { compact: boolean }) {
  const theme = useTheme();
  const styles = createStyles(theme, { compact, topInset: 0 });
  const pulse = useSkeletonPulse();

  return (
    <Animated.View style={[styles.skeletonNameShape, { opacity: pulse }]} />
  );
}

/** Pulsing circular placeholder for the header avatar while the real initial
 * is still resolving. Remains fully tappable via its parent Pressable. */
function HeaderAvatarSkeleton() {
  const theme = useTheme();
  const styles = createStyles(theme, { compact: false, topInset: 0 });
  const pulse = useSkeletonPulse();

  return (
    <Animated.View
      style={[styles.skeletonAvatarShape, { opacity: pulse }]}
      testID="header-avatar-skeleton"
    />
  );
}

interface AppHeaderProps {
  role: Role;
  userEmail?: string | null;
  isCompact?: boolean;
  activeTab?: MenuTab;
  onSelectTab?: (tab: MenuTab) => void;
  ordersDot?: boolean;
  ordersDotWarning?: boolean;
  status?: ServiceStatus;
  isSavingStatus?: boolean;
  onToggleStatus?: () => void;
  disabled?: boolean;
}

/**
 * Shared role-aware header: greeting + subtitle, desktop nav pills, chef-only
 * status slot, amber avatar. Users never receive a status toggle (spec 006).
 */
export function AppHeader({
  role,
  userEmail,
  isCompact,
  activeTab = 'menu',
  onSelectTab,
  ordersDot = false,
  ordersDotWarning = false,
  status,
  isSavingStatus = false,
  onToggleStatus,
  disabled = false,
}: AppHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme, {
    compact: isCompact ?? false,
    topInset: insets.top,
  });
  const router = useRouter();
  const pathname = usePathname();
  const { state } = useProfile(role, userEmail);
  const isChef = role === 'chef';

  // Latch a duplicate press within the window so a rapid multi-tap cannot push
  // the /profile route twice (the header stays tappable during the slow push
  // transition). Leaving a profile visit back onto the tabs re-arms the latch
  // so a deliberate return-and-tap is never swallowed by a stale timestamp.
  const lastAvatarPressRef = useRef(0);
  useEffect(() => {
    if (pathname !== '/profile') {
      lastAvatarPressRef.current = 0;
    }
  }, [pathname]);
  function handleProfileAvatarPress(): void {
    const now = Date.now();
    if (now - lastAvatarPressRef.current < DUPLICATE_PRESS_WINDOW_MS) {
      return;
    }
    lastAvatarPressRef.current = now;
    router.push(`/profile?role=${role}`);
  }
  // Header mirrors the Profile circle: first character of the signed-in
  // name. The display cache makes edits made on the Profile screen reflect
  // here instantly; the hook's own fetch covers a cold app start.
  const [cachedName, setCachedName] = useState(peekCachedDisplayName());
  useEffect(() => subscribeProfileDisplay(setCachedName), []);
  // Only treat a name as real when it came from an actual identity. A
  // placeholder profile ('User'/'Chef', email null) is used while the real
  // identity resolves, and must never render a personalized greeting. On a
  // page refresh the real name hydrates synchronously from the display cache.
  const profileName =
    state.status === 'ready' && state.profile.email !== null
      ? state.profile.displayName
      : null;
  const displayName = cachedName ?? profileName;
  const nameKnown = displayName !== null;
  const avatarInitial = nameKnown ? deriveInitial(displayName, role) : null;

  return (
    <View style={styles.header} testID="app-header">
      <View style={[styles.row, styles.maxWidth]}>
        <View style={styles.greetingBlock}>
          {nameKnown ? (
            <Text numberOfLines={1} style={styles.greeting}>
              {strings.profile.greetingTemplate.replace('{name}', displayName)}
            </Text>
          ) : (
            <HeaderSkeleton compact={isCompact ?? false} />
          )}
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
                  accessibilityState={{
                    selected: active,
                    disabled,
                  }}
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
          accessibilityState={{ disabled }}
          onPress={disabled ? undefined : handleProfileAvatarPress}
        >
          {avatarInitial ? (
            <Text style={styles.avatarInitial}>{avatarInitial}</Text>
          ) : (
            <HeaderAvatarSkeleton />
          )}
        </Pressable>
      </View>
    </View>
  );
}
