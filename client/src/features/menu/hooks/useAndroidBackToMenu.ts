import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useRouter } from 'expo-router';

import type { Role } from '../../auth/types';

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
