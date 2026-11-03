import { AppText as Text } from '../../../../../components/AppText/AppText';
import { Pressable, View } from 'react-native';
import { useEffect, useMemo, useRef } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { StatusToggle } from '../../StatusToggle/StatusToggle';
import type { Role } from '../../../../auth/types';
import type { ServiceStatus } from '../../../types';
import strings from '../../../../../constants/strings.json';
import { useTheme } from '../../../../../theme/ThemeProvider';
import { createStyles } from '../AppHeader.styles';
import { HeaderAvatarSkeleton } from './HeaderGreeting';
import { useAvatarData } from './HeaderGreeting';

const DUPLICATE_PRESS_WINDOW_MS = 800;

export function HeaderRight({
  role,
  userEmail,
  isChef,
  isCompact,
  status,
  isSavingStatus,
  onToggleStatus,
  disabled,
  topInset = 0,
}: {
  role: Role;
  userEmail?: string | null;
  isChef: boolean;
  isCompact: boolean;
  status?: ServiceStatus;
  isSavingStatus: boolean;
  onToggleStatus?: () => void;
  disabled: boolean;
  topInset?: number;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact: isCompact, topInset }),
    [theme, isCompact, topInset],
  );
  const router = useRouter();
  const pathname = usePathname();
  const { avatarInitial } = useAvatarData(role, userEmail);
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

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 0,
        flexWrap: 'nowrap',
        gap: 10,
      }}
    >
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
          <HeaderAvatarSkeleton compact={isCompact} topInset={topInset} />
        )}
      </Pressable>
    </View>
  );
}
