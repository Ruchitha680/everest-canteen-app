import { useRef } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '../../../auth/context/SessionContext';
import { isRole, type Role } from '../../../auth/types';
import { useProfile } from '../../../profile/hooks/useProfile';
import { useCart } from '../../../cart/context/CartContext';
import { useCartValidation } from '../../../cart/hooks/useCartValidation';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { ScreenBackHeader } from '../../../../components/ScreenBackHeader/ScreenBackHeader';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import { RazorpayWebViewCheckout } from '../../../payments/components/RazorpayWebViewCheckout/RazorpayWebViewCheckout';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';

import { CartOrderCard } from '../CartOrderCard/CartOrderCard';
import { NotificationBanner } from '../NotificationBanner/NotificationBanner';
import { PaymentResultPopup } from '../PaymentResultPopup/PaymentResultPopup';
import { PlaceOrderButton } from '../PlaceOrderButton/PlaceOrderButton';
import { ProcessingOverlay } from '../ProcessingOverlay/ProcessingOverlay';

import { useCartLines } from '../../hooks/useCartLines';
import { useCheckout } from '../../hooks/useCheckout';
import { useNotificationBanner } from '../../hooks/useNotificationBanner';
import { useOrderRemovalToast } from '../../hooks/useOrderRemovalToast';
import { useOngoingOrders } from '../../hooks/useOngoingOrders';
import { useOrdersHistory } from '../../hooks/useOrdersHistory';

import { createStyles } from './CheckoutScreen.styles';

export function CheckoutScreen({
  role,
  isCompact = false,
}: {
  role: Role;
  isCompact?: boolean;
}) {
  const session = useSession();
  const router = useRouter();

  useAndroidBackToMenu(session.role);
  const theme = useTheme();
  const responsive = useResponsive();
  const insets = useSafeAreaInsets();

  const styles = createStyles(theme, { scale: responsive.scale });

  const cart = useCart();

  const profileRole = isRole(session.role) ? session.role : role;

  const { state: profileState } = useProfile(profileRole);

  const { status: canteenStatus, items } = useMenuData();

  const validation = useCartValidation();

  const { lines, totals } = useCartLines();

  const hasLines = lines.length > 0;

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

  const { orders, refreshOrders } = useOrdersHistory({
    enableOngoingRefresh: true,
  });

  const { ongoingOrderIds } = useOngoingOrders(orders);

  const checkout = useCheckout({
    lines,
    totals,
    ownContact,
    orders,
    refreshOrders,
  });

  const banner = useNotificationBanner({
    active: true,
    cartHasItems: cart.hasItems,
    ongoingOrderIds,
  });

  const showBanner = banner.showNotificationBanner;

  const canPlaceOrder =
    hasLines &&
    totals.totalItems > 0 &&
    !checkout.placing &&
    validation.canPlaceOrder &&
    canteenStatus !== 'paused';

  // The "no longer available" / "removed from the menu" watcher lives here
  // now that the cart lives here (FR-016); it must exist in exactly one place
  // so the merged notice never double-fires.
  useOrderRemovalToast({ items, active: true });

  // After a confirmed order the cart is empty, so Checkout is worthless and
  // Back would return to it. Hand the user to their Orders instead — replace,
  // never push, so there is nothing to go back to (research D-006). This
  // covers the direct success path and the reconciliation path alike, because
  // both raise the same success popup. Navigation is deferred until the popup
  // is dismissed (overlay tap, back, or the 4s auto-dismiss) so the success
  // confirmation is actually visible before the screen unmounts.
  const navigatedAfterOrderRef = useRef(false);

  const handlePaymentPopupClose = () => {
    const wasSuccess = checkout.paymentPopup?.variant === 'success';
    checkout.closePaymentPopup();
    if (wasSuccess && !navigatedAfterOrderRef.current) {
      navigatedAfterOrderRef.current = true;
      router.replace(`/orders?role=${role}`);
    }
  };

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
          <View style={styles.body} testID="checkout-shell">
            <ScreenBackHeader
              title={strings.checkout.title}
              backAccessibilityLabel={strings.common.backAccessibilityLabel}
              topInset={insets.top}
              onBack={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace(`/menu?role=${role}`);
                }
              }}
              testIDPrefix="checkout"
            />

            {showBanner ? (
              <NotificationBanner
                testID="checkout-notification-banner"
                onEnable={banner.handleEnableNotifications}
                onDismiss={banner.handleDismissNotificationBanner}
                enabling={banner.enablingNotifications}
              />
            ) : null}

            <ScrollView
              style={styles.content}
              showsVerticalScrollIndicator={false}
              testID="checkout-screen"
            >
              <>
                {hasLines ? (
                  <CartOrderCard
                    lines={lines}
                    totals={totals}
                    isCompact={isCompact}
                  />
                ) : (
                  <View
                    style={[styles.bigCard, styles.emptyCard]}
                    testID="checkout-empty"
                  >
                    <MaterialIcons
                      name="shopping-cart"
                      size={48}
                      color={theme.colors.muted}
                      style={styles.emptyCartIcon}
                      testID="checkout-empty-icon"
                    />

                    <Text style={styles.emptyText}>
                      {strings.checkout.empty}
                    </Text>
                  </View>
                )}

                {canteenStatus === 'paused' ? (
                  <Text
                    style={styles.pausedMessage}
                    testID="checkout-paused-message"
                  >
                    {strings.orders.servicePausedMessage}
                  </Text>
                ) : null}
              </>
            </ScrollView>

            {hasLines ? (
              <PlaceOrderButton
                label={strings.orders.placeOrder}
                amount={totals.formattedTotal}
                disabled={!canPlaceOrder}
                onPress={() => {
                  void checkout.handlePlaceOrder();
                }}
                bottomInset={insets.bottom}
              />
            ) : null}
          </View>

          {checkout.webviewCheckout ? (
            <RazorpayWebViewCheckout
              session={checkout.webviewCheckout.session}
              onResult={checkout.handleWebViewResult}
            />
          ) : null}

          <PaymentResultPopup
            popup={checkout.paymentPopup}
            onClose={handlePaymentPopupClose}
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
