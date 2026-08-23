import { useWindowDimensions } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { TicketsScreen } from '../src/features/tickets/components/TicketsScreen/TicketsScreen';
import { dimensions } from '../src/theme/dimensions';

/**
 * Role-gated tickets route (spec 007): the URL param alone never grants
 * access — the UI is driven by the session role and mismatches redirect,
 * exactly like /menu.
 */
export default function TicketsRoute() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const sessionRole: Role = session.role;
  // Session role wins; wrong or missing URL param corrects itself.
  if (!isRole(params.role) || params.role !== sessionRole) {
    return <Redirect href={`/tickets?role=${sessionRole}`} />;
  }

  return (
    <TicketsScreen
      role={sessionRole}
      isCompact={width <= dimensions.mobileMaxWidth}
    />
  );
}
