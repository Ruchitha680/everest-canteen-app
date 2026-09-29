import { useMemo } from 'react';
import { View } from 'react-native';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { useResponsive } from '../../../../utils/responsive';
import {
  useKitchenQueueScreen,
  type QueueTab,
} from '../../hooks/useKitchenQueueScreen';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import { interpolateOrderAmount } from '../../../orders/services/formatOrderAmount';
import { createSegmentOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle.styles';
import { createStyles } from './KitchenScreen.styles';
import { KitchenNotice } from './KitchenNotice';
import { KitchenOrderList } from './KitchenOrderList';

const QUEUE_TABS: QueueTab[] = ['ongoing', 'delivered', 'cancelled'];

export function KitchenScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, isCompact, { scale: responsive.scale }),
    [theme, isCompact, responsive.scale],
  );
  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);

  useAndroidBackToMenu(session.role);

  const {
    queueTab,
    setQueueTab,
    queue,
    doneOrders,
    deliveredList,
    cancelledList,
    contacts,
    markingInProgress,
    acceptingInProgress,
    cancellingInProgress,
    refundFeatureEnabled,
    pendingCancelOrder,
    notice,
    queueTestIds,
    deliveredTestIds,
    cancelledTestIds,
    handleMarkDone,
    handleAccept,
    requestCancel,
    dismissCancel,
    confirmCancel,
  } = useKitchenQueueScreen();

  if (!session.uid || !isRole(session.role)) {
    return (
      <KitchenNotice
        isCompact={isCompact}
        testID="kitchen-sign-in-required"
        message={strings.kitchen.signInRequired}
      />
    );
  }

  const role = session.role;

  if (role !== 'chef') {
    return (
      <KitchenNotice
        isCompact={isCompact}
        testID="kitchen-access-denied"
        message={strings.kitchen.accessDenied}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.body}>
        <View style={styles.headerBar} testID="kitchen-filter-bar">
          <SegmentedToggle
            options={QUEUE_TABS.map((tab) => ({
              key: tab,
              label: strings.orders[tab],
            }))}
            activeKey={queueTab}
            onChange={(key) => setQueueTab(key as QueueTab)}
            styleOverrides={segmentStyles}
            testIDPrefix="kitchen-tab"
          />
        </View>

        <KitchenOrderList
          isCompact={isCompact}
          queueTab={queueTab}
          queue={queue}
          doneOrders={doneOrders}
          deliveredList={deliveredList}
          cancelledList={cancelledList}
          contacts={contacts}
          markingInProgress={markingInProgress}
          acceptingInProgress={acceptingInProgress}
          cancellingInProgress={cancellingInProgress}
          refundFeatureEnabled={refundFeatureEnabled}
          notice={notice}
          queueTestIds={queueTestIds}
          deliveredTestIds={deliveredTestIds}
          cancelledTestIds={cancelledTestIds}
          onMarkDone={(order) => {
            void handleMarkDone(order);
          }}
          onAccept={(order) => {
            void handleAccept(order);
          }}
          onCancel={requestCancel}
        />
      </View>
      <ConfirmDialog
        visible={pendingCancelOrder !== null}
        title={strings.kitchen.cancelDialogTitle}
        body={
          pendingCancelOrder
            ? interpolateOrderAmount(
                strings.kitchen.cancelDialogBody,
                pendingCancelOrder.amountPaise,
              )
            : ''
        }
        confirmLabel={strings.kitchen.cancelAndRefundAction}
        cancelLabel={strings.kitchen.keepOrderAction}
        loading={
          pendingCancelOrder !== null &&
          cancellingInProgress.has(pendingCancelOrder.orderId)
        }
        variant="delete"
        onConfirm={() => {
          void confirmCancel();
        }}
        onCancel={dismissCancel}
      />
    </View>
  );
}
