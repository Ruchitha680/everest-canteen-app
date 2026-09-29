import { useCallback, useMemo, useRef } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useProfile } from '../../../profile/hooks/useProfile';
import { useCart } from '../../../cart/context/CartContext';
import { useCartValidation } from '../../../cart/hooks/useCartValidation';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useFeatureFlags } from '../../../../services/featureFlags/FeatureFlagsContext';
import { useResponsive } from '../../../../utils/responsive';

import { NotificationBanner } from '../NotificationBanner/NotificationBanner';
import { PaymentResultPopup } from '../PaymentResultPopup/PaymentResultPopup';
import { RazorpayWebViewCheckout } from '../../../payments/components/RazorpayWebViewCheckout/RazorpayWebViewCheckout';

import type { StatusTab } from '../../types';
import { doneOrderWithinRetention } from '../../services/orderHistory';

import { CartOrderCard } from '../CartOrderCard/CartOrderCard';
import { DeliveredOrdersList } from '../DeliveredOrdersList/DeliveredOrdersList';
import { PlacedOrdersList } from '../PlacedOrdersList/PlacedOrdersList';
import { ProcessingOverlay } from '../ProcessingOverlay/ProcessingOverlay';

import { useCartLines } from '../../hooks/useCartLines';
import { useCheckout } from '../../hooks/useCheckout';
import { useNotificationBanner } from '../../hooks/useNotificationBanner';
import { useOrderRemovalToast } from '../../hooks/useOrderRemovalToast';
import { useOrdersHistory } from '../../hooks/useOrdersHistory';
import { useOrdersStatusTab } from '../../hooks/useOrdersStatusTab';

import { createSegmentOverrides, createStyles } from './OrdersScreen.styles';

const STATUS_TABS: StatusTab[] = ['ongoing', 'delivered'];

export function OrdersScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const responsive = useResponsive();

  const styles = createStyles(theme, { scale: responsive.scale });

  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);

  useAndroidBackToMenu(session.role);

  const cart = useCart();

  const profileRole = isRole(session.role) ? session.role : 'user';

  const { state: profileState } = useProfile(profileRole);

  const { items, status: canteenStatus } = useMenuData();

  const validation = useCartValidation();

  const { statusTab, setStatusTab } = useOrdersStatusTab();

  const { flags } = useFeatureFlags();

  useOrderRemovalToast({
    items,
    statusTab,
  });

  const { lines, totals } = useCartLines();

  const ownContact =
    profileState.status === 'ready' && profileState.profile
      ? {
          name: profileState.profile.displayName,
          ...(profileState.profile.phoneNumber
            ? {
                phone: profileState.profile.phoneNumber,
              }
            : {}),
        }
      : undefined;

  const settleProcessingRef = useRef<() => void>(() => undefined);

  const onProcessingSettled = useCallback(
    () => settleProcessingRef.current(),
    [],
  );

  const { orders, ordersLoaded, refreshOrders } = useOrdersHistory({
    statusTab,
    onProcessingSettled,
  });

  const checkout = useCheckout({
    lines,
    totals,
    ownContact,
    orders,
    refreshOrders,
  });

  settleProcessingRef.current = checkout.clearProcessing;

  // With the refund feature off the customer still sees only `Confirmed` here,
  // exactly as before. When on, `Accepted` and `Cancelled` also belong in On
  // going so the customer can track the order after the chef accepts it.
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

    return completed.sort((a, b) =>
      a.createdAt !== b.createdAt
        ? a.createdAt < b.createdAt
          ? 1
          : -1
        : a.orderId < b.orderId
          ? 1
          : a.orderId > b.orderId
            ? -1
            : 0,
    );
  }, [orders]);

  const banner = useNotificationBanner({
    statusTab,
    cartHasItems: cart.hasItems,
    ongoingOrderIds,
  });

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
            <View style={styles.headerBar} testID="orders-filter-bar">
              <SegmentedToggle
                options={STATUS_TABS.map((tab) => ({
                  key: tab,
                  label: strings.orders[tab],
                  ...(tab === 'ongoing'
                    ? {
                        badge: ongoingOrders.length,
                      }
                    : {}),
                }))}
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

            <ScrollView
              key={statusTab}
              style={styles.list}
              showsVerticalScrollIndicator={false}
              testID={
                statusTab === 'delivered'
                  ? 'orders-delivered-list'
                  : 'orders-history-list'
              }
            >
              {statusTab === 'delivered' ? (
                <DeliveredOrdersList
                  orders={doneOrders}
                  loaded={ordersLoaded}
                />
              ) : (
                <>
                  <Text style={styles.heading}>{strings.orders.title}</Text>

                  {lines.length === 0 ? (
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
                  ) : (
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
                  )}

                  {canteenStatus === 'paused' ? (
                    <Text
                      style={styles.pausedMessage}
                      testID="orders-paused-message"
                    >
                      {strings.orders.servicePausedMessage}
                    </Text>
                  ) : null}

                  <PlacedOrdersList orders={ongoingOrders} />
                </>
              )}
            </ScrollView>
          </View>

          {checkout.webviewCheckout ? (
            <RazorpayWebViewCheckout
              session={checkout.webviewCheckout.session}
              onResult={checkout.handleWebViewResult}
            />
          ) : null}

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
