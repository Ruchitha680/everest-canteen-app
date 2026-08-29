import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { usePathname, useRouter } from 'expo-router';

import { useSession } from '../../auth/context/SessionContext';
import { isRole } from '../../auth/types';

/**
 * Native back-stack fix for legal pages. The policy screens are reachable both
 * from Profile (a regular push, which pops back correctly) and via cold-start
 * deep links (URL / notification tap), where nothing sits beneath the page and
 * the Android back button falls through to the app root (Menu). This hook seeds
 * the Profile screen underneath the page so back always returns to Profile.
 */
export function useProfileBackSeed(): void {
  const router = useRouter();
  const pathname = usePathname();
  const { role } = useSession();
  const seeded = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web' || seeded.current || !isRole(role)) {
      return;
    }
    seeded.current = true;
    if (router.canGoBack()) {
      return;
    }
    router.replace(`/profile?role=${role}`);
    router.push(pathname);
  }, [role, router, pathname]);
}
