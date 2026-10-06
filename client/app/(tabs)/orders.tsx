import { useWindowDimensions } from 'react-native';
import { Redirect } from 'expo-router';

import { AuthGuard } from '../../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole } from '../../src/features/auth/types';
import { useSession } from '../../src/features/auth/context/SessionContext';
import { KitchenScreen } from '../../src/features/kitchen/components/KitchenScreen/KitchenScreen';
import { OrdersScreen } from '../../src/features/orders/components/OrdersScreen/OrdersScreen';
import { dimensions } from '../../src/theme/dimensions';


export default function OrdersRoute() {
  return (
    <AuthGuard>
      <OrdersGate />
    </AuthGuard>
  );
}

function OrdersGate() {
  const { width } = useWindowDimensions();
  const session = useSession();

  
  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const isCompact = width <= dimensions.mobileMaxWidth;

  if (session.role === 'chef') {
    return <KitchenScreen isCompact={isCompact} />;
  }

  return <OrdersScreen isCompact={isCompact} />;
}
