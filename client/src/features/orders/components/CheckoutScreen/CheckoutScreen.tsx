import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';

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
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';

import { CartOrderCard } from '../CartOrderCard/CartOrderCard';
import { NotificationBanner } from '../NotificationBanner/NotificationBanner';
import { PaymentResultPopup } from '../PaymentResultPopup/PaymentResultPopup';
import { PlaceOrderButton } from '../PlaceOrderButton/PlaceOrderButton';
import { ProcessingOverlay } from '../ProcessingOverlay/ProcessingOverlay';
import { UnavailableItemsBanner } from '../UnavailableItemsBanner/UnavailableItemsBanner';

import { useCartLines } from '../../hooks/useCartLines';
import { useCheckout } from '../../hooks/useCheckout';
import { useNotificationBanner } from '../../hooks/useNotificationBanner';
import { useOngoingOrders } from '../../hooks/useOngoingOrders';
import { useOrderRemovalToast } from '../../hooks/useOrderRemovalToast';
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

  const styles = createStyles(theme, {
    scale: responsive.scale,
    gutter: responsive.gutter,
  });

  const cart = useCart();

  const profileRole = isRole(session.role) ? session.role : role;

  const { state: profileState } = useProfile(profileRole);

  const { status: canteenStatus, items } = useMenuData();

  const validation = useCartValidation();

  const { lines, totals } = useCartLines();

  const hasLines = lines.length > 0;

  const unavailableItems = useMemo(
    () =>
      lines
        .filter((line) => line.isUnavailable)
        .map((line) => ({ id: line.id, name: line.name })),
    [lines],
  );

  const [bannerItems, setBannerItems] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const [dismissedUnavailableKey, setDismissedUnavailableKey] = useState<
    string | null
  >(null);

  const unavailableKey = bannerItems.map((item) => item.id).join('|');
  const bannerNames = bannerItems.map((item) => item.name);

  const linesById = new Map(lines.map((line) => [line.id, line]));
  const keptBannerItems = bannerItems.filter((item) => {
    const line = linesById.get(item.id);
    return !line || line.isUnavailable;
  });
  const keptBannerIds = new Set(keptBannerItems.map((item) => item.id));
  const nextBannerItems = [
    ...keptBannerItems,
    ...unavailableItems.filter((item) => !keptBannerIds.has(item.id)),
  ];
  const bannerItemsChanged =
    nextBannerItems.length !== bannerItems.length ||
    nextBannerItems.some(
      (item, index) =>
        item.id !== bannerItems[index]?.id ||
        item.name !== bannerItems[index]?.name,
    );

  if (bannerItemsChanged) {
    setBannerItems(nextBannerItems);
  }

  const showUnavailableBanner =
    bannerItems.length > 0 && dismissedUnavailableKey !== unavailableKey;

  const handleAddMoreItems = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.push(`/menu?role=${role}`);
    }
  };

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

  const { orders, refreshOrders } = useOrdersHistory({});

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

  useOrderRemovalToast({ items, active: true });

  const navigatedAfterOrderRef = useRef(false);

  useEffect(() => {
    const popup = checkout.paymentPopup;
    if (popup?.variant !== 'success' || navigatedAfterOrderRef.current) {
      return;
    }

    navigatedAfterOrderRef.current = true;
    router.replace(
      `/orders?role=${role}&paymentSuccess=true&paymentAmount=${encodeURIComponent(popup.amount ?? totals.formattedTotal)}`,
    );
  }, [checkout.paymentPopup, role, router, totals.formattedTotal]);

  const handlePaymentPopupClose = () => {
    checkout.closePaymentPopup();
  };

  const handleRetryPayment = () => {
    checkout.closePaymentPopup();
    void checkout.handlePlaceOrder();
  };

  return (
    <View style={styles.screen}>
      {checkout.processingOrder ? (
        <ProcessingOverlay
          testID="order-processing"
          message={strings.orders.processingOrder}
        />
      ) : checkout.placing &&
        !checkout.webviewCheckout &&
        !checkout.razorpayActive ? (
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
              headerBackgroundColor={theme.colors.checkoutBg}
              showHeaderBorder={false}
              horizontalPadding={responsive.gutter}
              backCircleSize={theme.dimensions.avatarSize}
              backIconSize={theme.typography.iconSize.lg}
              titleSize={theme.typography.size.xl}
              onBack={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace(`/menu?role=${role}`);
                }
              }}
              testIDPrefix="checkout"
            />

            <ScrollView
              style={[
                styles.content,
                showBanner && styles.contentWithNotificationBanner,
              ]}
              showsVerticalScrollIndicator={false}
              testID="checkout-screen"
            >
              <View style={styles.inner} testID="checkout-content-inner">
                {showBanner ? (
                  <NotificationBanner
                    testID="checkout-notification-banner"
                    onEnable={banner.handleEnableNotifications}
                    onDismiss={banner.handleDismissNotificationBanner}
                    enabling={banner.enablingNotifications}
                  />
                ) : null}

                {showUnavailableBanner ? (
                  <UnavailableItemsBanner
                    names={bannerNames}
                    onDismiss={() => {
                      setDismissedUnavailableKey(unavailableKey);
                      setBannerItems([]);
                    }}
                    testID="checkout-unavailable-banner"
                  />
                ) : null}

                {hasLines ? (
                  <CartOrderCard
                    lines={lines}
                    totals={totals}
                    isCompact={isCompact}
                    onAddMoreItems={handleAddMoreItems}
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
                  <Animated.View
                    entering={FadeIn.duration(motion.duration.short4)}
                    style={styles.pausedNotice}
                    testID="checkout-paused-message"
                  >
                    <View style={styles.pausedNoticeIcon}>
                      <Feather
                        name="pause"
                        size={theme.typography.size.sm}
                        color={theme.colors.delete}
                      />
                    </View>
                    <View style={styles.pausedNoticeContent}>
                      <Text style={styles.pausedNoticeTitle}>
                        {strings.checkout.pausedTitle}
                      </Text>
                      <Text style={styles.pausedNoticeBody}>
                        {strings.checkout.pausedBody}
                      </Text>
                    </View>
                  </Animated.View>
                ) : null}
              </View>
            </ScrollView>

            {hasLines ? (
              <PlaceOrderButton
                label={strings.orders.placeOrder}
                amount={totals.formattedTotal}
                disabled={!canPlaceOrder}
                paused={canteenStatus === 'paused'}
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
            popup={
              checkout.paymentPopup?.variant === 'success'
                ? null
                : checkout.paymentPopup
            }
            amount={checkout.paymentPopup?.amount ?? totals.formattedTotal}
            onClose={handlePaymentPopupClose}
            onRetry={handleRetryPayment}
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
