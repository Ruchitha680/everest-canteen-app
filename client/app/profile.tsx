import { Redirect, useLocalSearchParams } from 'expo-router';

import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { ProfileScreen } from '../src/features/profile/components/ProfileScreen/ProfileScreen';

/**
 * Role-gated profile route: the URL param alone never grants access — the UI
 * is driven by the session role and mismatches redirect to the member's own
 * menu view (spec 008, FR-014).
 */
export default function ProfileRoute() {
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const sessionRole: Role = session.role;
  if (!isRole(params.role) || params.role !== sessionRole) {
    return <Redirect href={`/menu?role=${sessionRole}`} />;
  }

  return <ProfileScreen role={sessionRole} />;
}
