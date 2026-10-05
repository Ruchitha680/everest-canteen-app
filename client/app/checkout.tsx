import { Redirect, useLocalSearchParams } from 'expo-router';

import { AuthGuard } from '../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { CheckoutScreen } from '../src/features/orders/components/CheckoutScreen/CheckoutScreen';

/**
 * Protected checkout route (spec 016): AuthGuard enforces membership; the URL
 * param alone never grants access — the UI is driven by the session role, a
 * chef is sent to their own menu view, and any role mismatch redirects to the
 * member's own menu (mirrors spec 010's ProfileGate, FR-025).
 */
export default function CheckoutRoute() {
  return (
    <AuthGuard>
      <CheckoutGate />
    </AuthGuard>
  );
}

function CheckoutGate() {
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();

  // AuthGuard guarantees a role here; this stays as a TS-narrowing safety.
  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const sessionRole: Role = session.role;
  if (sessionRole === 'chef') {
    return <Redirect href={`/menu?role=${sessionRole}`} />;
  }

  if (!isRole(params.role) || params.role !== sessionRole) {
    return <Redirect href={`/menu?role=${sessionRole}`} />;
  }

  return <CheckoutScreen role={sessionRole} />;
}
