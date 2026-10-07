import { useCallback, useMemo, useRef } from 'react';
import { FlatList, Platform, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useProfile } from '../../../profile/hooks/useProfile';
import { useCart } from '../../../cart/context/CartContext';
import { useCartValidation } from '../../../cart/hooks/useCartValidation';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useFeatureFlags } from '../../../../services/featureFlags/FeatureFlagsContext';
import { useResponsive } from '../../../../utils/responsive';

import { NotificationBanner } from '../NotificationBanner/NotificationBanner';
import { PaymentResultPopup } from '../PaymentResultPopup/PaymentResultPopup';
import { RazorpayWebViewCheckout } from '../../../payments/components/RazorpayWebViewCheckout/RazorpayWebViewCheckout';

import type { StatusTab } from '../../types';
import { doneOrderWithinRetention } from '../../services/orderHistory';
import { compareNewestFirst } from '../../services/compareNewestFirst';
import { interpolateOrderAmount } from '../../services/formatOrderAmount';

import { CartOrderCard } from '../CartOrderCard/CartOrderCard';
import { DeliveredOrdersList } from '../DeliveredOrdersList/DeliveredOrdersList';
import { PlacedOrdersList } from '../PlacedOrdersList/PlacedOrdersList';
import { ProcessingOverlay } from '../ProcessingOverlay/ProcessingOverlay';

import { useCartLines } from '../../hooks/useCartLines';
import { useCheckout } from '../../hooks/useCheckout';
import { useCustomerCancel } from '../../hooks/useCustomerCancel';
import { useNotificationBanner } from '../../hooks/useNotificationBanner';
import { useOrderRemovalToast } from '../../hooks/useOrderRemovalToast';
import { useOrdersHistory } from '../../hooks/useOrdersHistory';
import { useOrdersStatusTab } from '../../hooks/useOrdersStatusTab';

import { createSegmentOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle.styles';
import { createStyles } from './OrdersScreen.styles';

const STATUS_TABS: StatusTab[] = ['ongoing', 'delivered'];

export function OrdersScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const responsive = useResponsive();

  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.width],
  );

  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);

  useAndroidBackToMenu(session.role);

  const cart = useCart();

  const profileRole = isRole(session.role) ? session.role : 'user';

  const { state: profileState } = useProfile(profileRole);

  const { items, status: canteenStatus } = useMenuData();

  const validation = useCartValidation();

  const { statusTab, setStatusTab, listRef } = useOrdersStatusTab();

  const { flags } = useFeatureFlags();

  useOrderRemovalToast({
    items,
    statusTab,
  });

  const { lines, totals } = useCartLines();

  const ownContact = useMemo(() => {
    if (profileState.status !== 'ready' || !profileState.profile) {
      return undefined;
    }

    return {
      name: profileState.profile.displayName,
      ...(profileState.profile.phoneNumber
        ? {
            phone: profileState.profile.phoneNumber,
          }
        : {}),
    };
  }, [profileState]);

  const settleProcessingRef = useRef<() => void>(() => undefined);

  const onProcessingSettled = useCallback(
    () => settleProcessingRef.current(),
    [],
  );

  const { orders, ordersLoaded, refreshOrders } = useOrdersHistory({
    statusTab,
    onProcessingSettled,
  });

  const customerCancel = useCustomerCancel({ refreshOrders });
  const { cancelEnabled, cancellingOrderId } = customerCancel;

  const checkout = useCheckout({
    lines,
    totals,
    ownContact,
    orders,
    refreshOrders,
  });

  settleProcessingRef.current = checkout.clearProcessing;

  const ongoingOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (order.status === 'Confirmed') {
          return true;
        }
        if (!flags.refundFeature) {
          return false;
        }
        return order.status === 'Accepted' || order.status === 'Cancelled';
      }),
    [orders, flags.refundFeature],
  );

  const ongoingOrderIds = useMemo(
    () => ongoingOrders.map((order) => order.orderId),
    [ongoingOrders],
  );

  const doneOrders = useMemo(() => {
    const completed = orders.filter(
      (order) => order.status === 'Done' && doneOrderWithinRetention(order),
    );

    return completed.sort(compareNewestFirst);
  }, [orders]);

  const banner = useNotificationBanner({
    statusTab,
    cartHasItems: cart.hasItems,
    ongoingOrderIds,
  });

  const statusOptions = useMemo(
    () =>
      STATUS_TABS.map((tab) => ({
        key: tab,
        label: strings.orders[tab],
        ...(tab === 'ongoing'
          ? {
              badge: ongoingOrders.length,
            }
          : {}),
      })),
    [ongoingOrders.length],
  );

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <View style={styles.screen}>
      {checkout.processingOrder ? (
        <ProcessingOverlay
          testID="order-processing"
          message={strings.orders.processingOrder}
        />
      ) : checkout.placing && !checkout.webviewCheckout ? (
        <ProcessingOverlay
          testID="payment-redirect-overlay"
          message={
            checkout.checkingPaymentStatus
              ? strings.payments.paymentCancelledChecking
              : strings.payments.redirectingToPayment
          }
        />
      ) : (
        <>
          <View style={styles.body}>
            <FlatList
              key={statusTab}
              ref={listRef}
              style={styles.list}
              showsVerticalScrollIndicator={false}
              testID={
                statusTab === 'delivered'
                  ? 'orders-delivered-list'
                  : 'orders-history-list'
              }
              data={statusTab === 'delivered' ? doneOrders : []}
              keyExtractor={(item) => item.orderId}
              renderItem={() => null}
              ListHeaderComponent={
                <>
                  <View style={styles.headerBar} testID="orders-filter-bar">
                    <SegmentedToggle
                      options={statusOptions}
                      activeKey={statusTab}
                      onChange={(key) => setStatusTab(key as StatusTab)}
                      styleOverrides={segmentStyles}
                      testIDPrefix="status-tab"
                    />
                  </View>

                  {banner.showNotificationBanner ? (
                    <NotificationBanner
                      testID="orders-notification-banner"
                      onEnable={banner.handleEnableNotifications}
                      onDismiss={banner.handleDismissNotificationBanner}
                      enabling={banner.enablingNotifications}
                    />
                  ) : null}

                  {statusTab === 'delivered' ? (
                    <DeliveredOrdersList
                      orders={doneOrders}
                      loaded={ordersLoaded}
                      idToken={session.idToken}
                    />
                  ) : (
                    <>
                      <Text style={styles.heading}>{strings.orders.title}</Text>

                      {lines.length === 0 ? (
                        <Animated.View
                          entering={FadeIn.duration(
                            motion.transition.crossFade.enter,
                          )}
                          exiting={FadeOut.duration(
                            motion.transition.crossFade.exit,
                          )}
                        >
                          <View
                            style={[styles.bigCard, styles.emptyCard]}
                            testID="orders-empty"
                          >
                            <MaterialIcons
                              name="shopping-cart"
                              size={48}
                              color={theme.colors.muted}
                              style={styles.emptyCartIcon}
                              testID="orders-empty-icon"
                            />

                            <Text style={styles.emptyText}>
                              {strings.orders.empty}
                            </Text>
                          </View>
                        </Animated.View>
                      ) : (
                        <Animated.View
                          entering={FadeIn.duration(
                            motion.transition.crossFade.enter,
                          )}
                          exiting={FadeOut.duration(
                            motion.transition.crossFade.exit,
                          )}
                        >
                          <CartOrderCard
                            lines={lines}
                            totals={totals}
                            canPlaceOrder={validation.canPlaceOrder}
                            canteenStatus={canteenStatus}
                            placing={checkout.placing}
                            isCompact={isCompact}
                            onPlaceOrder={() => {
                              void checkout.handlePlaceOrder();
                            }}
                          />
                        </Animated.View>
                      )}

                      {canteenStatus === 'paused' ? (
                        <Text
                          style={styles.pausedMessage}
                          testID="orders-paused-message"
                        >
                          {strings.orders.servicePausedMessage}
                        </Text>
                      ) : null}

                      {customerCancel.notice ? (
                        <Text
                          style={styles.cancelNotice}
                          testID="orders-cancel-notice"
                        >
                          {customerCancel.notice}
                        </Text>
                      ) : null}

                      <PlacedOrdersList
                        orders={ongoingOrders}
                        onCancelOrder={
                          cancelEnabled
                            ? customerCancel.requestCancel
                            : undefined
                        }
                        cancellingOrderId={cancellingOrderId}
                        idToken={session.idToken}
                      />
                    </>
                  )}
                </>
              }
            />
          </View>

          {checkout.webviewCheckout ? (
            <RazorpayWebViewCheckout
              session={checkout.webviewCheckout.session}
              onResult={checkout.handleWebViewResult}
            />
          ) : null}

          <ConfirmDialog
            visible={customerCancel.pendingCancelOrder !== null}
            title={strings.orders.cancelDialogTitle}
            body={
              customerCancel.pendingCancelOrder
                ? interpolateOrderAmount(
                    strings.orders.cancelDialogBody,
                    customerCancel.pendingCancelOrder.amountPaise,
                  )
                : ''
            }
            confirmLabel={strings.orders.cancelAndRefundAction}
            cancelLabel={strings.orders.keepOrderAction}
            loading={cancellingOrderId !== null}
            onCancel={customerCancel.dismissCancel}
            onConfirm={() => {
              void customerCancel.confirmCancel();
            }}
          />

          <PaymentResultPopup
            popup={checkout.paymentPopup}
            onClose={checkout.closePaymentPopup}
          />

          {Platform.OS === 'web' ? (
            <NotificationPermissionModal
              visible={banner.notificationPopupVisible}
              onClose={() => banner.setNotificationPopupVisible(false)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}
