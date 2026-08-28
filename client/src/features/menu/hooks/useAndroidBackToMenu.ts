import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useRouter } from 'expo-router';

import type { Role } from '../../auth/types';

/**
 * Android-only: intercept the hardware back button / back gesture on the
 * non-menu tab screens and always return to /menu, keeping the natural pop
 * behavior on web and iOS. Tab navigation itself is untouched — tapping a
 * tab still `router.push`es as before; only the back action is redirected.
 *
 * Uses `router.dismissTo`, which pops the stack down to /menu, or replaces
 * the current screen with /menu when it is not in the stack (e.g. a deep
 * link that landed here first). Native modals close first via their own
 * `onRequestClose`, so this only fires on the base screen.
 *
 * A single handler is registered per screen; on Android the native stack
 * dispatches the back event to the top (focused) screen's handler first, so
 * the correct screen owns the gesture at any moment.
 */
export function useAndroidBackToMenu(role: Role | null | undefined): void {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS !== 'android' || !role) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        router.dismissTo({ pathname: '/menu', params: { role } });
        return true;
      },
    );

    return () => {
      subscription.remove();
    };
  }, [router, role]);
}
