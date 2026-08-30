import { useWindowDimensions } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { AuthGuard } from '../../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../../src/features/auth/types';
import { useSession } from '../../src/features/auth/context/SessionContext';
import { ErrorBoundary } from '../../src/components/ErrorBoundary/ErrorBoundary';
import { TicketsScreen } from '../../src/features/tickets/components/TicketsScreen/TicketsScreen';
import { dimensions } from '../../src/theme/dimensions';

/**
 * Protected tickets route (spec 010): AuthGuard enforces membership; the URL
 * param alone never grants access — the UI is driven by the session role and
 * mismatches redirect, exactly like /menu (spec 007).
 */
export default function TicketsRoute() {
  return (
    <AuthGuard>
      <TicketsGate />
    </AuthGuard>
  );
}

function TicketsGate() {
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
    return <Redirect href={`/tickets?role=${sessionRole}`} />;
  }

  return (
    <ErrorBoundary>
      <TicketsScreen
        role={sessionRole}
        isCompact={width <= dimensions.mobileMaxWidth}
      />
    </ErrorBoundary>
  );
}
