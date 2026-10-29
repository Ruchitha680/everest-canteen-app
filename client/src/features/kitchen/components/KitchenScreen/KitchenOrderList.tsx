import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { FlatList } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { EmptyOrdersCard } from '../../../orders/components/EmptyOrdersCard/EmptyOrdersCard';
import {
  OrderCard,
  type OrderCardTestIds,
} from '../../../orders/components/OrderCard/OrderCard';
import type { OrderSummary } from '../../../orders/types';
import type { UserContact } from '../../../tickets/services/userNameResolver';
import type { QueueTab } from '../../hooks/useKitchenQueueScreen';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { useSession } from '../../../auth/context/SessionContext';
import { createStyles } from './KitchenOrderList.styles';

export function KitchenOrderList({
  isCompact,
  queueTab,
  queue,
  doneOrders,
  deliveredList,
  cancelledList,
  contacts,
  markingInProgress,
  acceptingInProgress,
  cancellingInProgress,
  refundFeatureEnabled,
  notice,
  queueTestIds,
  deliveredTestIds,
  cancelledTestIds,
  onMarkDone,
  onAccept,
  onCancel,
}: {
  isCompact: boolean;
  queueTab: QueueTab;
  queue: OrderSummary[];
  doneOrders: OrderSummary[];
  deliveredList: OrderSummary[];
  cancelledList: OrderSummary[];
  contacts: Map<string, UserContact>;
  markingInProgress: Set<string>;
  acceptingInProgress: Set<string>;
  cancellingInProgress: Set<string>;
  refundFeatureEnabled: boolean;
  notice: string | null;
  queueTestIds: Map<string, OrderCardTestIds>;
  deliveredTestIds: Map<string, OrderCardTestIds>;
  cancelledTestIds: Map<string, OrderCardTestIds>;
  onMarkDone: (order: OrderSummary) => void;
  onAccept: (order: OrderSummary) => void;
  onCancel: (order: OrderSummary) => void;
}) {
  const theme = useTheme();
  const responsive = useResponsive();
  const session = useSession();

  const styles = useMemo(
    () => createStyles(theme, isCompact, { scale: responsive.scale }),
    [theme, isCompact, responsive.scale],
  );

  return (
    <FlatList
      key={queueTab}
      style={styles.list}
      showsVerticalScrollIndicator={false}
      testID={
        queueTab === 'delivered'
          ? 'kitchen-delivered-list'
          : queueTab === 'cancelled'
            ? 'kitchen-cancelled-list'
            : 'kitchen-queue-list'
      }
      data={
        queueTab === 'delivered'
          ? deliveredList
          : queueTab === 'cancelled'
            ? cancelledList
            : queue
      }
      keyExtractor={(item) => item.orderId}
      renderItem={({ item: order }) =>
        queueTab === 'cancelled' ? (
          <Animated.View
            entering={FadeIn.duration(motion.transition.crossFade.enter)}
            exiting={FadeOut.duration(motion.transition.crossFade.exit)}
          >
            <OrderCard
              order={order}
              contact={contacts.get(order.uid)}
              testIDs={cancelledTestIds.get(order.orderId)}
              idToken={session.idToken}
            />
          </Animated.View>
        ) : queueTab === 'delivered' ? (
          <Animated.View
            entering={FadeIn.duration(motion.transition.crossFade.enter)}
            exiting={FadeOut.duration(motion.transition.crossFade.exit)}
          >
            <OrderCard
              order={order}
              contact={contacts.get(order.uid)}
              testIDs={deliveredTestIds.get(order.orderId)}
              idToken={session.idToken}
            />
          </Animated.View>
        ) : (
          <Animated.View
            entering={FadeIn.duration(motion.transition.crossFade.enter)}
            exiting={FadeOut.duration(motion.transition.crossFade.exit)}
          >
            <OrderCard
              order={order}
              contact={contacts.get(order.uid)}
              onMarkDone={() => onMarkDone(order)}
              markingDone={markingInProgress.has(order.orderId)}
              showStatusActions
              onAccept={
                refundFeatureEnabled ? () => onAccept(order) : undefined
              }
              onCancel={
                refundFeatureEnabled ? () => onCancel(order) : undefined
              }
              accepting={acceptingInProgress.has(order.orderId)}
              cancelling={cancellingInProgress.has(order.orderId)}
              testIDs={queueTestIds.get(order.orderId)}
              idToken={session.idToken}
            />
          </Animated.View>
        )
      }
      ListHeaderComponent={
        queueTab === 'cancelled' ? (
          <>
            <Text style={styles.heading} testID="kitchen-cancelled-heading">
              {strings.orders.cancelled}
            </Text>
            {cancelledList.length === 0 ? (
              <EmptyOrdersCard
                message={strings.orders.cancelledEmpty}
                testID="kitchen-cancelled-empty"
              />
            ) : null}
          </>
        ) : queueTab === 'delivered' ? (
          <>
            <Text style={styles.heading} testID="kitchen-delivered-heading">
              {strings.orders.delivered}
            </Text>
            {doneOrders.length === 0 && deliveredList.length === 0 ? (
              <EmptyOrdersCard
                message={strings.orders.deliveredEmpty}
                testID="kitchen-delivered-empty"
              />
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.heading}>{strings.kitchen.title}</Text>
            {notice !== null ? (
              <Text style={styles.notice} testID="kitchen-notice">
                {notice}
              </Text>
            ) : null}
            {queue.length === 0 ? (
              <EmptyOrdersCard
                message={strings.kitchen.empty}
                testID="kitchen-empty"
              />
            ) : null}
          </>
        )
      }
    />
  );
}
