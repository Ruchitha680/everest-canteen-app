import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useNavigation, usePathname, useRouter } from 'expo-router';

import { useSession } from '../../auth/context/SessionContext';
import { isRole } from '../../auth/types';

export function useProfileBackSeed(): void {
  const router = useRouter();
  const navigation = useNavigation();
  const pathname = usePathname();
  const { role } = useSession();
  const seeded = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web' || seeded.current || !isRole(role)) {
      return;
    }
    const previous = navigation.getState()?.routes.at(-2);
    if (previous?.name === 'profile') {
      return;
    }
    seeded.current = true;
    router.replace(`/profile?role=${role}`);
    router.push(pathname);
  }, [navigation, role, router, pathname]);
}
