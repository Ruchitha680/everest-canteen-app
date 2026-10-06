import { Redirect, useLocalSearchParams } from 'expo-router';

import { ScreenTransition } from '../src/components/ScreenTransition/ScreenTransition';
import { AuthGuard } from '../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { ProfileScreen } from '../src/features/profile/components/ProfileScreen/ProfileScreen';

/**
 * Protected profile route (spec 010): AuthGuard enforces membership; the URL
 * param alone never grants access — the UI is driven by the session role and
 * mismatches redirect to the member's own menu view (spec 008, FR-014).
 */
export default function ProfileRoute() {
  return (
    <AuthGuard>
      <ProfileGate />
    </AuthGuard>
  );
}

function ProfileGate() {
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();

  // AuthGuard guarantees a role here; this stays as a TS-narrowing safety.
  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const sessionRole: Role = session.role;
  if (!isRole(params.role) || params.role !== sessionRole) {
    return <Redirect href={`/menu?role=${sessionRole}`} />;
  }

  return (
    <ScreenTransition>
      <ProfileScreen role={sessionRole} />
    </ScreenTransition>
  );
}
