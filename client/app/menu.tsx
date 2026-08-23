import { useWindowDimensions } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { MenuScreen } from '../src/features/menu/components/MenuScreen/MenuScreen';
import { dimensions } from '../src/theme/dimensions';

/**
 * Role-gated menu route: the URL param alone never grants access — the UI is
 * driven by the session role and mismatches redirect (spec 006, US3.6).
 */
export default function MenuRoute() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();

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
    />
  );
}
