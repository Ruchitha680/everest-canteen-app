import { useWindowDimensions } from 'react-native';
import { Redirect } from 'expo-router';

import { isRole } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { KitchenScreen } from '../src/features/kitchen/components/KitchenScreen/KitchenScreen';
import { dimensions } from '../src/theme/dimensions';

export default function KitchenRoute() {
  const { width } = useWindowDimensions();
  const session = useSession();

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  if (session.role !== 'chef') {
    return <Redirect href="/orders" />;
  }

  return <KitchenScreen isCompact={width <= dimensions.mobileMaxWidth} />;
}
