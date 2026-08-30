import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useNavigation, usePathname, useRouter } from 'expo-router';

import { useSession } from '../../auth/context/SessionContext';
import { isRole } from '../../auth/types';

/**
 * Native back-stack fix for legal pages. The policy screens are reachable both
 * from Profile (a regular push, which pops back correctly) and via deep links
 * (URL / notification tap) that land on top of whatever is currently open —
 * often the role home (Menu). If Menu is left beneath the page, the Android
 * back button / edge swipe falls through to it instead of Profile.
 *
 * This hook seeds the Profile screen directly beneath the page whenever the
 * screen underneath is not already Profile, so back always returns to Profile.
 */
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
