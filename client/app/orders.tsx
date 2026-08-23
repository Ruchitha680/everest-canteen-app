import { useWindowDimensions } from 'react-native';

import { OrdersScreen } from '../src/features/orders/components/OrdersScreen/OrdersScreen';
import { dimensions } from '../src/theme/dimensions';

export default function OrdersRoute() {
  const { width } = useWindowDimensions();
  return <OrdersScreen isCompact={width <= dimensions.mobileMaxWidth} />;
}
