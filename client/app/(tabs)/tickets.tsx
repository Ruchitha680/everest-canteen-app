import { useWindowDimensions } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { AuthGuard } from '../../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../../src/features/auth/types';
import { useSession } from '../../src/features/auth/context/SessionContext';
import { ErrorBoundary } from '../../src/components/ErrorBoundary/ErrorBoundary';
import { TicketsScreen } from '../../src/features/tickets/components/TicketsScreen/TicketsScreen';
import { dimensions } from '../../src/theme/dimensions';


export default function TicketsRoute() {
  return (
    <AuthGuard>
      <TicketsGate />
    </AuthGuard>
  );
}

function TicketsGate() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{
    role?: string;
    loadingPreview?: string;
  }>();
  const session = useSession();

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const sessionRole: Role = session.role;
  if (!isRole(params.role) || params.role !== sessionRole) {
    return <Redirect href={`/tickets?role=${sessionRole}`} />;
  }

  return (
    <ErrorBoundary>
      <TicketsScreen
        role={sessionRole}
        isCompact={width <= dimensions.mobileMaxWidth}
        showLoadingPreview={__DEV__ && params.loadingPreview === '1'}
      />
    </ErrorBoundary>
  );
}
