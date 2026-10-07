import { Redirect, useLocalSearchParams } from 'expo-router';

import { AuthGuard } from '../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { CheckoutScreen } from '../src/features/orders/components/CheckoutScreen/CheckoutScreen';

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
