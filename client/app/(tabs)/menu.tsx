import { useWindowDimensions } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { AuthGuard } from '../../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../../src/features/auth/types';
import { useSession } from '../../src/features/auth/context/SessionContext';
import { MenuScreen } from '../../src/features/menu/components/MenuScreen/MenuScreen';
import { dimensions } from '../../src/theme/dimensions';

/**
 * Protected menu route (spec 010): AuthGuard enforces membership; the URL
 * param alone never grants access — the UI is driven by the session role and
 * mismatches redirect (spec 006, US3.6).
 */
export default function MenuRoute() {
  return (
    <AuthGuard>
      <MenuGate />
    </AuthGuard>
  );
}

function MenuGate() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();

  // AuthGuard guarantees a role here; this stays as a TS-narrowing safety.
  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const sessionRole: Role = session.role;
  // Session role wins; wrong or missing URL param corrects itself.
  if (!isRole(params.role) || params.role !== sessionRole) {
    return <Redirect href={`/menu?role=${sessionRole}`} />;
  }

  return (
    <MenuScreen
      role={sessionRole}
      isCompact={width <= dimensions.mobileMaxWidth}
      userUid={session.user?.uid ?? null}
    />
  );
}
