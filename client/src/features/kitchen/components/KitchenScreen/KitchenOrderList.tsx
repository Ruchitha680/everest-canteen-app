import { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import {
  OrderCard,
  type OrderCardTestIds,
} from '../../../orders/components/OrderCard/OrderCard';
import type { OrderSummary } from '../../../orders/types';
import type { UserContact } from '../../../tickets/services/userNameResolver';
import type { QueueTab } from '../../hooks/useKitchenQueueScreen';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './KitchenOrderList.styles';

export function KitchenOrderList({
  isCompact,
  queueTab,
  queue,
  doneOrders,
  deliveredList,
  contacts,
  markingInProgress,
  acceptingInProgress,
  cancellingInProgress,
  refundFeatureEnabled,
  notice,
  queueTestIds,
  deliveredTestIds,
  onMarkDone,
  onAccept,
  onCancel,
}: {
  isCompact: boolean;
  queueTab: QueueTab;
  queue: OrderSummary[];
  doneOrders: OrderSummary[];
  deliveredList: OrderSummary[];
  contacts: Map<string, UserContact>;
  markingInProgress: Set<string>;
  acceptingInProgress: Set<string>;
  cancellingInProgress: Set<string>;
  refundFeatureEnabled: boolean;
  notice: string | null;
  queueTestIds: Map<string, OrderCardTestIds>;
  deliveredTestIds: Map<string, OrderCardTestIds>;
  onMarkDone: (order: OrderSummary) => void;
  onAccept: (order: OrderSummary) => void;
  onCancel: (order: OrderSummary) => void;
}) {
  const theme = useTheme();
  const responsive = useResponsive();

  const styles = useMemo(
    () => createStyles(theme, isCompact, { scale: responsive.scale }),
    [theme, isCompact, responsive.scale],
  );

  return (
    <ScrollView
      key={queueTab}
      style={styles.list}
      showsVerticalScrollIndicator={false}
      testID={
        queueTab === 'delivered'
          ? 'kitchen-delivered-list'
          : 'kitchen-queue-list'
      }
    >
      {queueTab === 'delivered' ? (
        <>
          <Text style={styles.heading} testID="kitchen-delivered-heading">
            {strings.orders.delivered}
          </Text>
          {doneOrders.length === 0 && deliveredList.length === 0 ? (
            <View
              style={[styles.emptyShell, styles.emptyCard]}
              testID="kitchen-delivered-empty"
            >
              <Text style={styles.emptyText}>
                {strings.orders.deliveredEmpty}
              </Text>
            </View>
          ) : (
            deliveredList.map((order) => (
              <Animated.View
                key={order.orderId}
                layout={LinearTransition.duration(motion.duration.medium1)}
              >
                <Animated.View
                  entering={FadeIn.duration(motion.transition.crossFade.enter)}
                  exiting={FadeOut.duration(motion.transition.crossFade.exit)}
                >
                  <OrderCard
                    order={order}
                    contact={contacts.get(order.uid)}
                    testIDs={deliveredTestIds.get(order.orderId)}
                  />
                </Animated.View>
              </Animated.View>
            ))
          )}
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
            <View
              style={[styles.emptyShell, styles.emptyCard]}
              testID="kitchen-empty"
            >
              <Text style={styles.emptyText}>{strings.kitchen.empty}</Text>
            </View>
          ) : (
            queue.map((order) => (
              <Animated.View
                key={order.orderId}
                layout={LinearTransition.duration(motion.duration.medium1)}
              >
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
                  />
                </Animated.View>
              </Animated.View>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}
