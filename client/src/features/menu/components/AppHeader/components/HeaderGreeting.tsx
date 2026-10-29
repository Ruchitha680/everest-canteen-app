import { AppText as Text } from '../../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import strings from '../../../../../constants/strings.json';
import { useTheme } from '../../../../../theme/ThemeProvider';
import type { Role } from '../../../../auth/types';
import {
  peekCachedDisplayName,
  subscribeProfileDisplay,
} from '../../../../profile/services/profileDisplayCache';
import { useProfile } from '../../../../profile/hooks/useProfile';
import { deriveInitial } from '../../../../profile/services/profileService';
import { createStyles } from '../AppHeader.styles';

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

export function HeaderNameSkeleton({
  compact,
  topInset = 0,
}: {
  compact: boolean;
  topInset?: number;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, topInset }),
    [theme, compact, topInset],
  );
  const pulse = useSkeletonPulse();
  return (
    <Animated.View style={[styles.skeletonNameShape, { opacity: pulse }]} />
  );
}

export function HeaderAvatarSkeleton({
  compact = false,
  topInset = 0,
}: {
  compact?: boolean;
  topInset?: number;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, topInset }),
    [theme, compact, topInset],
  );
  const pulse = useSkeletonPulse();
  return (
    <Animated.View
      style={[styles.skeletonAvatarShape, { opacity: pulse }]}
      testID="header-avatar-skeleton"
    />
  );
}

export function HeaderGreeting({
  role,
  userEmail,
  compact,
  isChef,
  topInset = 0,
}: {
  role: Role;
  userEmail?: string | null;
  compact: boolean;
  isChef: boolean;
  topInset?: number;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, topInset }),
    [theme, compact, topInset],
  );
  const { state } = useProfile(role, userEmail);
  const [cachedName, setCachedName] = useState(peekCachedDisplayName());
  useEffect(() => subscribeProfileDisplay(setCachedName), []);

  const profileName =
    state.status === 'ready' && state.profile.email !== null
      ? state.profile.displayName
      : null;
  const displayName = cachedName ?? profileName;
  const nameKnown = displayName !== null;

  return (
    <View style={styles.greetingBlock}>
      {nameKnown ? (
        <Text numberOfLines={1} style={styles.greeting}>
          {strings.profile.greetingTemplate.replace('{name}', displayName)}
        </Text>
      ) : (
        <HeaderNameSkeleton compact={compact} topInset={topInset} />
      )}
      <Text style={styles.subtitle}>
        {isChef
          ? strings.menu.chefGreetingSubtitle
          : strings.menu.userGreetingSubtitle}
      </Text>
    </View>
  );
}

export function useAvatarData(role: Role, userEmail?: string | null) {
  const { state } = useProfile(role, userEmail);
  const [cachedName, setCachedName] = useState(peekCachedDisplayName());
  useEffect(() => subscribeProfileDisplay(setCachedName), []);
  const profileName =
    state.status === 'ready' && state.profile.email !== null
      ? state.profile.displayName
      : null;
  const displayName = cachedName ?? profileName;
  const nameKnown = displayName !== null;
  const avatarInitial = nameKnown ? deriveInitial(displayName, role) : null;
  return { avatarInitial };
}
