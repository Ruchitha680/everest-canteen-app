import { useWindowDimensions } from 'react-native';

import { OrdersScreen } from '../src/features/orders/components/OrdersScreen/OrdersScreen';
import { dimensions } from '../src/theme/dimensions';

/**
 * Orders shows the Figma-style screen: shared header, sticky Ongoing/Delivered
 * status tabs, and the live cart underneath (spec 007 follow-up). Full order
 * history ships with its own spec later.
 */
export default function OrdersRoute() {
  const { width } = useWindowDimensions();
  return <OrdersScreen isCompact={width <= dimensions.mobileMaxWidth} />;
}
