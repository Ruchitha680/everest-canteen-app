import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { AuthGuard } from '../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { useMenuData } from '../src/features/menu/context/MenuDataContext';
import type { ServiceStatus } from '../src/features/menu/types';
import { CheckoutScreen } from '../src/features/orders/components/CheckoutScreen/CheckoutScreen';
import { dimensions } from '../src/theme/dimensions';

export default function CheckoutRoute() {
  return (
    <AuthGuard>
      <CheckoutGate />
    </AuthGuard>
  );
}

function CheckoutGate() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();
  const { status, isMenuReady } = useMenuData();
  const [entryStatus, setEntryStatus] = useState<ServiceStatus | null>(
    isMenuReady ? status : null,
  );

  useEffect(() => {
    if (entryStatus === null && isMenuReady) {
      setEntryStatus(status);
    }
  }, [entryStatus, isMenuReady, status]);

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

  if (entryStatus === 'paused') {
    return <Redirect href={`/menu?role=${sessionRole}`} />;
  }

  return (
    <CheckoutScreen
      role={sessionRole}
      isCompact={width <= dimensions.mobileMaxWidth}
    />
  );
}
