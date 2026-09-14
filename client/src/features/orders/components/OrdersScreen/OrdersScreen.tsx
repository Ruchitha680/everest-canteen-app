import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  Redirect,
  useFocusEffect,
  useIsFocused,
  useLocalSearchParams,
} from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useProfile } from '../../../profile/hooks/useProfile';
import { useNotificationPreference } from '../../../profile/hooks/useNotificationPreference';
import { useCart } from '../../../cart/context/CartContext';
import { useCartValidation } from '../../../cart/hooks/useCartValidation';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { usePaymentLock } from '../../context/PaymentLockContext';
import { DEFAULT_MAX_QUANTITY } from '../../../menu/data/menuData';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { FoodImage } from '../../../menu/components/FoodImage/FoodImage';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { InlineWarning } from '../../../../components/InlineWarning/InlineWarning';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { OrderCard } from '../OrderCard/OrderCard';
import { NotificationBanner } from '../NotificationBanner/NotificationBanner';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import type { OrderSummary, PaymentPopup } from '../../types';
import { PaymentResultPopup } from '../PaymentResultPopup/PaymentResultPopup';
import { listOrders } from '../../services/ordersApi';
import { doneOrderWithinRetention } from '../../services/orderHistory';
import {
  computeFeeBreakdown,
  daysSinceFreePlanStart,
  isFreeWindowActive,
} from '../../services/feeBreakdown';
import {
  loadUserOrders,
  subscribeToUserOrders,
} from '../../services/userOrdersStorage';
import {
  confirmAndCreateOrder,
  createCheckoutSession,
  resolvePaymentStatus,
} from '../../../payments/services/paymentsApi';
import {
  clearPendingPayment,
  readPendingPayment,
  storePendingPayment,
} from '../../../payments/services/pendingPaymentStorage';
import { setCart } from '../../../cart/services/cartApi';
import {
  openCheckout,
  isNativeRazorpayAvailable,
} from '../../../payments/services/razorpayCheckout';
import { RazorpayWebViewCheckout } from '../../../payments/components/RazorpayWebViewCheckout/RazorpayWebViewCheckout';
import type { CheckoutResult, CheckoutSession } from '../../../payments/types';
import { useResponsive } from '../../../../utils/responsive';
import { getDeviceFCMToken } from '../../../notifications/hooks/useFCMToken';
import { createSegmentOverrides, createStyles } from './OrdersScreen.styles';

type StatusTab = 'ongoing' | 'delivered';

const STATUS_TABS: StatusTab[] = ['ongoing', 'delivered'];

const MIN_NOTIFICATION_ENABLE_MS = 2000;

export function OrdersScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = createStyles(theme, isCompact, {
    scale: responsive.scale,
  });
  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);

  useAndroidBackToMenu(session.role);

  const cart = useCart();

  const profileRole = isRole(session.role) ? session.role : 'user';
  const { state: profileState } = useProfile(profileRole);

  const { items, status: canteenStatus } = useMenuData();
  const validation = useCartValidation();

  const [statusTab, setStatusTab] = useState<StatusTab>('ongoing');
  const [placing, setPlacing] = useState(false);
  const [processingOrder, setProcessingOrder] = useState(false);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [paymentPopup, setPaymentPopup] = useState<PaymentPopup | null>(null);
  const closePaymentPopup = useCallback(() => setPaymentPopup(null), []);

  const [pendingConfirmOrderId, setPendingConfirmOrderId] = useState<
    string | null
  >(null);

  const { lock, unlock } = usePaymentLock();

  useEffect(() => {
    if (placing || processingOrder || paymentPopup !== null) {
      lock();
    } else {
      unlock();
    }
  }, [placing, processingOrder, paymentPopup, lock, unlock]);

  useEffect(() => () => unlock(), [unlock]);

  const { tab: viewCartTab } = useLocalSearchParams<{ tab?: string }>();

  useFocusEffect(
    useCallback(() => {
      if (viewCartTab === 'ongoing') {
        setStatusTab('ongoing');
      }
    }, [viewCartTab]),
  );

  const [webviewCheckout, setWebviewCheckout] = useState<{
    session: CheckoutSession;
    resolve: (result: CheckoutResult) => void;
  } | null>(null);

  const webviewResolveRef = useRef<((result: CheckoutResult) => void) | null>(
    null,
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevItemsRef = useRef<
    Map<string, { name: string; isAvailable: boolean }>
  >(new Map());
  const isFocused = useIsFocused();

  const [ordersRefresh, setOrdersRefresh] = useState(0);

  const { enabled: notificationsEnabled, setEnabled: setNotificationEnabled } =
    useNotificationPreference(session.getIdToken);
  const [suppressedOrderIds, setSuppressedOrderIds] = useState<string[] | null>(
    null,
  );
  const [notificationPopupVisible, setNotificationPopupVisible] =
    useState(false);
  const [enablingNotifications, setEnablingNotifications] = useState(false);

  const ongoingOrderIds = useMemo(
    () =>
      orders
        .filter((order) => order.status === 'Confirmed')
        .map((o) => o.orderId),
    [orders],
  );

  useEffect(() => {
    if (suppressedOrderIds === null) {
      return;
    }

    const newOrderConfirmed = ongoingOrderIds.some(
      (id) => !suppressedOrderIds.includes(id),
    );
    if (newOrderConfirmed) {
      setSuppressedOrderIds(null);
    }
  }, [ongoingOrderIds, suppressedOrderIds]);

  const cartHasItems = useMemo(
    () => Object.values(cart.quantities).some((qty) => (qty ?? 0) > 0),
    [cart.quantities],
  );

  const showNotificationBanner =
    statusTab === 'ongoing' &&
    cartHasItems &&
    !notificationsEnabled &&
    suppressedOrderIds === null;

  const handleDismissNotificationBanner = useCallback(() => {
    setSuppressedOrderIds([...ongoingOrderIds]);
  }, [ongoingOrderIds]);

  const handleEnableNotifications = useCallback(() => {
    if (Platform.OS === 'web') {
      setNotificationPopupVisible(true);
      return;
    }
    if (enablingNotifications) {
      return;
    }

    setEnablingNotifications(true);
    const minLoader = new Promise<void>((resolve) =>
      setTimeout(() => resolve(), MIN_NOTIFICATION_ENABLE_MS),
    );
    void Promise.all([setNotificationEnabled(true), minLoader]).finally(() => {
      setEnablingNotifications(false);
      handleDismissNotificationBanner();
    });
  }, [
    enablingNotifications,
    handleDismissNotificationBanner,
    setNotificationEnabled,
  ]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const reconcile = async (showSuccessPopup: boolean) => {
      const razorpayOrderId = await readPendingPayment();
      if (!razorpayOrderId || cancelled) {
        return;
      }

      let token: string | null = null;
      try {
        token = await session.getIdToken();
      } catch {
        token = null;
      }
      if (!token || cancelled) {
        return;
      }

      try {
        const response = await resolvePaymentStatus(razorpayOrderId, token);
        if (!cancelled && response.paid) {
          await clearPendingPayment();
          setPendingConfirmOrderId(null);
          cart.reset();
          setOrdersRefresh((count) => count + 1);
          if (showSuccessPopup) {
            setPaymentPopup({
              variant: 'success',
              title: strings.payments.paymentSuccessTitle,
              message: strings.payments.paymentSuccess,
            });
          }
        }
      } catch {}
    };

    void reconcile(true);

    if (typeof document !== 'undefined') {
      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          void reconcile(false);
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      return () => {
        cancelled = true;
        document.removeEventListener('visibilitychange', onVisibilityChange);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [session, cart, readPendingPayment]);

  useEffect(() => {
    if (!pendingConfirmOrderId) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const MAX_ATTEMPTS = 36;
    const INTERVAL_MS = 5000;

    const poll = async () => {
      if (cancelled) {
        return;
      }

      let token: string | null = null;
      try {
        token = await session.getIdToken();
      } catch {
        token = null;
      }
      if (!token) {
        if (attempts < MAX_ATTEMPTS) {
          timer = setTimeout(poll, INTERVAL_MS);
        }
        return;
      }

      try {
        const response = await resolvePaymentStatus(
          pendingConfirmOrderId,
          token,
        );
        if (!cancelled && response.paid) {
          setPendingConfirmOrderId(null);
          void clearPendingPayment();
          cart.reset();
          setOrdersRefresh((count) => count + 1);
          return;
        }
      } catch {
        console.warn(
          '[checkout] Pending payment reconciliation failed:',
          pendingConfirmOrderId,
        );
      }

      if (cancelled) {
        return;
      }
      attempts += 1;
      if (attempts < MAX_ATTEMPTS) {
        timer = setTimeout(poll, INTERVAL_MS);
      }
    };

    timer = setTimeout(poll, 2500);

    return () => {
      cancelled = true;
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [pendingConfirmOrderId, session, cart]);

  useEffect(() => {
    if (isFocused && statusTab === 'ongoing') {
      const prevItems = prevItemsRef.current;
      const cartItemIds = Object.keys(cart.quantities).filter(
        (id) => (cart.quantities[id] ?? 0) > 0,
      );

      const hiddenNames: string[] = [];
      const deletedNames: string[] = [];

      for (const itemId of cartItemIds) {
        const current = items.find((i) => i.id === itemId);
        const prev = prevItems.get(itemId);

        const isDeleted = !current;
        const isHidden = current !== undefined && !current.isAvailable;

        if (isDeleted) {
          deletedNames.push(prev?.name ?? itemId);
          cart.remove(itemId);
        } else if (isHidden) {
          hiddenNames.push(current!.name);
          cart.remove(itemId);
        }
      }

      const removedNames = [...hiddenNames, ...deletedNames];

      if (removedNames.length > 0) {
        const namesStr = removedNames.join(', ');
        let msg: string;

        if (hiddenNames.length > 0 && deletedNames.length > 0) {
          msg = strings.orders.itemsHidden.replace('{names}', namesStr);
        } else if (deletedNames.length > 0) {
          msg =
            deletedNames.length === 1
              ? strings.orders.itemDeleted.replace('{name}', deletedNames[0]!)
              : strings.orders.itemsDeleted.replace('{names}', namesStr);
        } else {
          msg =
            hiddenNames.length === 1
              ? strings.orders.itemHidden.replace('{name}', hiddenNames[0]!)
              : strings.orders.itemsHidden.replace('{names}', namesStr);
        }

        if (toastTimerRef.current) {
          clearTimeout(toastTimerRef.current);
        }

        setToastMessage(msg);

        toastTimerRef.current = setTimeout(() => {
          toastTimerRef.current = null;
          setToastMessage(null);
        }, 4000);
      }

      const next = new Map<string, { name: string; isAvailable: boolean }>();

      for (const item of items) {
        const qty = cart.quantities[item.id] ?? 0;

        if (qty > 0) {
          next.set(item.id, {
            name: item.name,
            isAvailable: item.isAvailable,
          });
        }
      }

      prevItemsRef.current = next;
    }
  }, [items, cart, isFocused, statusTab]);

  useEffect(() => {
    let mounted = true;

    const refresh = () => {
      void loadUserOrders().then((cached) => {
        if (mounted) {
          if (cached) {
            if (Platform.OS === 'android') {
              LayoutAnimation.configureNext(
                LayoutAnimation.Presets.easeInEaseOut,
              );
            }
            setOrders(cached);
          }
          setOrdersLoaded(true);
        }
      });
    };

    refresh();

    const unsubscribe = subscribeToUserOrders(refresh, () =>
      session.getIdToken(),
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [session.user?.uid]);

  const ongoingOrders = useMemo(
    () => orders.filter((order) => order.status === 'Confirmed'),
    [orders],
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

  const lines =
    statusTab === 'ongoing'
      ? Object.entries(cart.quantities)
          .map(([itemId, qty]) => {
            const item = items.find((candidate) => candidate.id === itemId);

            if (!item || qty <= 0) {
              return null;
            }

            const itemValidation = validation.itemValidations.find(
              (value) => value.itemId === itemId,
            );

            return {
              id: itemId,
              name: item.name,
              price: item.price,
              imageUrl: item.imageUrl,
              qty,
              minQuantity: item.minQuantity,
              maxQuantity: item.maxQuantity,
              isUnavailable: itemValidation?.isUnavailable ?? false,
              isBelowMinimum: itemValidation?.isBelowMinimum ?? false,
              requiredMinimum: itemValidation?.requiredMinimum ?? null,
            };
          })
          .filter((line): line is NonNullable<typeof line> => line !== null)
      : [];

  const totals = useMemo(() => {
    const totalItems = lines.reduce((sum, line) => sum + line.qty, 0);

    const amount = lines.reduce((sum, line) => sum + line.price * line.qty, 0);

    const now = new Date();
    const fees = computeFeeBreakdown(amount, daysSinceFreePlanStart(now));
    const feesWaived = isFreeWindowActive(now);

    const countLabel =
      totalItems === 1
        ? strings.orders.itemsCountOne.replace('{count}', '1')
        : strings.orders.itemsCountOther.replace('{count}', String(totalItems));

    return {
      totalItems,
      formattedTotal: `₹${amount.toFixed(2)}`,
      countLabel,
      feesWaived,
      formattedProcessingFee: `₹${(
        fees.processingFee + fees.processingGst
      ).toFixed(2)}`,
      formattedSettlementFee: `₹${(
        fees.settlementFee + fees.settlementGst
      ).toFixed(2)}`,
    };
  }, [lines]);

  useEffect(() => {
    if (statusTab !== 'ongoing') {
      return;
    }

    let cancelled = false;

    session
      .getIdToken()
      .then((token) => (token ? listOrders(token) : null))
      .then((response) => {
        if (!cancelled && response) {
          setOrders(response.orders);

          if (response.orders.length > 0) {
            setProcessingOrder(false);
          }
        }
        if (!cancelled) {
          setOrdersLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProcessingOrder(false);
          setOrdersLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [statusTab, session.user?.uid, ordersRefresh]);

  const handleWebViewResult = useCallback((result: CheckoutResult) => {
    webviewResolveRef.current?.(result);
    webviewResolveRef.current = null;
    setWebviewCheckout(null);
  }, []);

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const ownContact =
    profileState.status === 'ready' && profileState.profile
      ? {
          name: profileState.profile.displayName,
          ...(profileState.profile.phoneNumber
            ? { phone: profileState.profile.phoneNumber }
            : {}),
        }
      : undefined;

  async function resolveCheckoutSession(
    session: CheckoutSession,
    token: string,
  ): Promise<'paid' | 'not_paid' | 'error'> {
    try {
      const fcmToken = await getDeviceFCMToken();
      const response = await resolvePaymentStatus(
        session.razorpayOrderId,
        token,
        fcmToken ?? undefined,
      );
      return response.paid ? 'paid' : 'not_paid';
    } catch (err) {
      console.warn('[checkout] Payment resolution failed:', err);
      return 'error';
    }
  }

  async function handlePlaceOrder(): Promise<void> {
    if (placing || totals.totalItems === 0) {
      return;
    }

    setPlacing(true);

    try {
      const token = await session.getIdToken();

      if (!token) {
        setPaymentPopup({
          variant: 'error',
          title: strings.payments.signInRequiredTitle,
          message: strings.payments.signInRequired,
        });
        return;
      }

      let checkoutSession: CheckoutSession;

      try {
        checkoutSession = await createCheckoutSession(
          lines.map((line) => ({
            itemId: line.id,
            quantity: line.qty,
          })),
          token,
        );
      } catch {
        setPaymentPopup({
          variant: 'error',
          title: strings.payments.checkoutFailedTitle,
          message: strings.payments.checkoutFailed,
        });
        return;
      }

      setPendingConfirmOrderId(null);
      await storePendingPayment(checkoutSession.razorpayOrderId);

      let result: CheckoutResult;

      if (Platform.OS === 'android' && !isNativeRazorpayAvailable()) {
        result = await new Promise<CheckoutResult>((resolve) => {
          webviewResolveRef.current = resolve;

          setWebviewCheckout({
            session: checkoutSession,
            resolve,
          });
        });

        setWebviewCheckout(null);
        webviewResolveRef.current = null;
      } else {
        result = await openCheckout(checkoutSession);
      }

      if (result.kind === 'cancelled') {
        const resolved = await resolveCheckoutSession(checkoutSession, token);

        if (resolved === 'paid') {
          await clearPendingPayment();
          cart.reset();
          setOrdersRefresh((count) => count + 1);
          setPaymentPopup({
            variant: 'success',
            title: strings.payments.paymentSuccessTitle,
            message: strings.payments.paymentSuccess,
          });
          return;
        }

        if (resolved === 'not_paid') {
          await clearPendingPayment();
          setOrdersRefresh((count) => count + 1);
          setPaymentPopup({
            variant: 'error',
            title: strings.payments.paymentCancelledTitle,
            message: strings.payments.paymentCancelled,
          });
          return;
        }

        setPendingConfirmOrderId(checkoutSession.razorpayOrderId);
        setOrdersRefresh((count) => count + 1);
        setPaymentPopup({
          variant: 'error',
          title: strings.payments.paymentCancelledTitle,
          message: strings.payments.paymentCancelled,
        });
        return;
      }

      if (result.kind === 'failed') {
        await clearPendingPayment();
        setPaymentPopup({
          variant: 'error',
          title: strings.payments.paymentFailedTitle,
          message: result.message || strings.payments.paymentFailed,
        });
        setOrdersRefresh((count) => count + 1);
        return;
      }

      if (result.kind === 'unconfirmed') {
        const resolved = await resolveCheckoutSession(checkoutSession, token);

        if (resolved === 'paid') {
          await clearPendingPayment();
          cart.reset();
          setOrdersRefresh((count) => count + 1);
          setPaymentPopup({
            variant: 'success',
            title: strings.payments.paymentSuccessTitle,
            message: strings.payments.paymentSuccess,
          });
          return;
        }

        if (resolved === 'not_paid') {
          await clearPendingPayment();
          setOrdersRefresh((count) => count + 1);
          setPaymentPopup({
            variant: 'error',
            title: strings.payments.paymentNotCompletedTitle,
            message: strings.payments.paymentNotCompleted,
          });
          return;
        }

        setPendingConfirmOrderId(checkoutSession.razorpayOrderId);
        setOrdersRefresh((count) => count + 1);
        setPaymentPopup({
          variant: 'error',
          title: strings.payments.paymentNotCompletedTitle,
          message: strings.payments.paymentNotCompleted,
        });
        return;
      }

      try {
        setProcessingOrder(true);

        try {
          await setCart(cart.quantities);
        } catch (err) {
          console.warn(
            '[checkout] Server cart sync failed after payment:',
            err,
          );
        }

        const fcmToken = await getDeviceFCMToken();

        await confirmAndCreateOrder(
          {
            ...result.confirmation,
            customerName: ownContact?.name,
            customerPhone: ownContact?.phone,
            fcmToken: fcmToken ?? undefined,
          },
          token,
        );
      } catch {
        setProcessingOrder(false);
        setPendingConfirmOrderId(checkoutSession.razorpayOrderId);
        setOrdersRefresh((count) => count + 1);
        setPaymentPopup({
          variant: 'success',
          title: strings.payments.paymentSuccessTitle,
          message: strings.payments.paymentSuccess,
        });
        cart.reset();
        return;
      }

      await clearPendingPayment();
      cart.reset();
      setOrdersRefresh((count) => count + 1);
      setProcessingOrder(false);
      setPaymentPopup({
        variant: 'success',
        title: strings.payments.paymentSuccessTitle,
        message: strings.payments.paymentSuccess,
      });
    } finally {
      setPlacing(false);
    }
  }

  return (
    <View style={styles.screen}>
      {processingOrder ? (
        <View style={styles.processingOverlayFull} testID="order-processing">
          <ActivityIndicator size="large" color={theme.colors.orangeDeep} />

          <Text style={styles.processingText}>
            {strings.orders.processingOrder}
          </Text>
        </View>
      ) : placing && !webviewCheckout ? (
        <View
          style={styles.processingOverlayFull}
          testID="payment-redirect-overlay"
        >
          <ActivityIndicator size="large" color={theme.colors.orangeDeep} />

          <Text style={styles.processingText}>
            {strings.payments.redirectingToPayment}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.body}>
            <View style={styles.headerBar} testID="orders-filter-bar">
              <SegmentedToggle
                options={STATUS_TABS.map((tab) => ({
                  key: tab,
                  label: strings.orders[tab],
                  ...(tab === 'ongoing' ? { badge: ongoingOrders.length } : {}),
                }))}
                activeKey={statusTab}
                onChange={(key) => setStatusTab(key as StatusTab)}
                styleOverrides={segmentStyles}
                testIDPrefix="status-tab"
              />
            </View>

            {showNotificationBanner ? (
              <NotificationBanner
                testID="orders-notification-banner"
                onEnable={handleEnableNotifications}
                onDismiss={handleDismissNotificationBanner}
                enabling={enablingNotifications}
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
              {statusTab === 'ongoing' && toastMessage ? (
                <View
                  style={styles.removalBanner}
                  testID="removal-banner"
                  accessibilityRole="alert"
                >
                  <View style={styles.removalBannerIcon}>
                    <MaterialIcons
                      name="error"
                      size={14}
                      color={theme.colors.textPrimary}
                    />
                  </View>

                  <Text style={styles.removalBannerText}>{toastMessage}</Text>
                </View>
              ) : null}

              {statusTab === 'delivered' ? (
                <>
                  <Text
                    style={styles.heading}
                    testID="orders-delivered-heading"
                  >
                    {strings.orders.delivered}
                  </Text>

                  {!ordersLoaded ? (
                    <View style={styles.emptyScreen}>
                      <ActivityIndicator
                        size="large"
                        color={theme.colors.orangeDeep}
                        testID="orders-delivered-loading"
                      />
                    </View>
                  ) : doneOrders.length === 0 ? (
                    <View style={styles.emptyScreen}>
                      <CenteredState
                        emoji="📦"
                        message={strings.orders.deliveredEmpty}
                        testID="orders-delivered-empty"
                      />
                    </View>
                  ) : (
                    <View style={styles.activeOrders}>
                      {doneOrders.map((order) => (
                        <OrderCard
                          key={order.orderId}
                          order={order}
                          showContact={false}
                        />
                      ))}
                    </View>
                  )}
                </>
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
                    <View style={styles.bigCard}>
                      {lines.map((line, index) => (
                        <View
                          key={line.id}
                          testID={`order-line-${line.id}`}
                          style={[
                            styles.lineRow,
                            index < lines.length - 1 && styles.lineDivider,
                            line.isUnavailable && styles.lineUnavailable,
                          ]}
                        >
                          <View style={styles.imageBox}>
                            <FoodImage uri={line.imageUrl} label={line.name} />
                          </View>

                          <View style={styles.lineInfo}>
                            <View style={styles.nameRow}>
                              <Text
                                numberOfLines={2}
                                style={[
                                  styles.name,
                                  line.isUnavailable &&
                                    styles.nameStrikethrough,
                                ]}
                              >
                                {line.name}
                              </Text>

                              {line.isUnavailable ? (
                                <View style={styles.unavailableBadge}>
                                  <Text style={styles.unavailableBadgeText}>
                                    {strings.realtimeSync.unavailableBadge}
                                  </Text>
                                </View>
                              ) : null}
                            </View>

                            <View style={styles.metaRow}>
                              <Text
                                style={styles.price}
                              >{`₹${line.price}`}</Text>

                              <View style={styles.metaControls}>
                                <View style={styles.metaStepper}>
                                  <QuantityStepper
                                    quantity={line.qty}
                                    onIncrement={() =>
                                      cart.increment(
                                        line.id,
                                        line.minQuantity ?? undefined,
                                        line.maxQuantity ??
                                          DEFAULT_MAX_QUANTITY,
                                      )
                                    }
                                    onDecrement={() =>
                                      cart.decrement(
                                        line.id,
                                        line.minQuantity ?? undefined,
                                      )
                                    }
                                    min={line.minQuantity ?? undefined}
                                    minTooltip={
                                      line.minQuantity
                                        ? strings.menu.minQuantityTooltip.replace(
                                            '{minQty}',
                                            String(line.minQuantity),
                                          )
                                        : undefined
                                    }
                                    max={
                                      line.maxQuantity ?? DEFAULT_MAX_QUANTITY
                                    }
                                    maxTooltip={
                                      line.maxQuantity
                                        ? strings.menu.maxQuantityTooltip.replace(
                                            '{maxQty}',
                                            String(line.maxQuantity),
                                          )
                                        : undefined
                                    }
                                    testID={`cart-stepper-${line.id}`}
                                    disabled={line.isUnavailable}
                                  />
                                </View>

                                <Pressable
                                  testID={`cart-remove-${line.id}`}
                                  onPress={() => cart.remove(line.id)}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${strings.orders.removeItem} ${line.name}`}
                                  style={styles.removeButton}
                                  hitSlop={8}
                                >
                                  <MaterialIcons
                                    name="close"
                                    size={16}
                                    color={theme.colors.muted}
                                  />
                                </Pressable>
                              </View>
                            </View>
                          </View>
                        </View>
                      ))}

                      {lines
                        .filter((line) => line.isBelowMinimum)
                        .map((line) => (
                          <View
                            key={`warn-${line.id}`}
                            style={styles.warningRow}
                          >
                            <InlineWarning
                              message={strings.realtimeSync.minQuantityWarning
                                .replace('{itemName}', line.name)
                                .replace(
                                  '{minQty}',
                                  String(line.requiredMinimum),
                                )}
                              testID={`warning-${line.id}`}
                            />
                          </View>
                        ))}

                      <View style={styles.feeRows} testID="orders-fee-rows">
                        <View style={styles.feeRow}>
                          <Text style={styles.feeLabel}>
                            {totals.feesWaived
                              ? strings.orders.feeProcessingLabel
                              : strings.orders.feeProcessingRateLabel}
                          </Text>

                          <Text
                            style={styles.feeValue}
                            testID="orders-fee-processing"
                          >
                            {totals.formattedProcessingFee}
                          </Text>
                        </View>

                        <View style={styles.feeRow}>
                          <Text style={styles.feeLabel}>
                            {totals.feesWaived
                              ? strings.orders.feeSettlementLabel
                              : strings.orders.feeSettlementRateLabel}
                          </Text>

                          <Text
                            style={styles.feeValue}
                            testID="orders-fee-settlement"
                          >
                            {totals.formattedSettlementFee}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.totalBand}>
                        <Text style={styles.totalLabel}>
                          {`${strings.orders.totalLabel} · ${totals.countLabel}`}
                        </Text>

                        <Text
                          style={styles.totalValue}
                          testID="orders-grand-total"
                        >
                          {totals.formattedTotal}
                        </Text>
                      </View>

                      <View style={styles.placeOrderArea}>
                        <Pressable
                          testID="place-order-button"
                          onPress={() => {
                            void handlePlaceOrder();
                          }}
                          disabled={
                            totals.totalItems === 0 ||
                            placing ||
                            !validation.canPlaceOrder ||
                            canteenStatus === 'paused'
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`${strings.orders.placeOrder} · ${totals.formattedTotal}`}
                          accessibilityState={{
                            disabled:
                              totals.totalItems === 0 ||
                              placing ||
                              !validation.canPlaceOrder ||
                              canteenStatus === 'paused',
                          }}
                          style={(state) => {
                            const { pressed, hovered } =
                              state as typeof state & {
                                hovered?: boolean;
                              };

                            return [
                              styles.placeOrderButton,
                              (hovered || pressed) &&
                                styles.placeOrderButtonHovered,
                              (totals.totalItems === 0 ||
                                !validation.canPlaceOrder ||
                                canteenStatus === 'paused') &&
                                styles.placeOrderButtonDisabled,
                            ];
                          }}
                        >
                          <View style={styles.placeOrderContent}>
                            <Text
                              style={styles.placeOrderLabel}
                              testID="place-order-label"
                            >
                              {strings.orders.placeOrder}
                            </Text>
                            <Text
                              style={styles.placeOrderAmount}
                              testID="place-order-amount"
                            >
                              {totals.formattedTotal}
                            </Text>
                          </View>
                        </Pressable>
                      </View>
                    </View>
                  )}

                  {canteenStatus === 'paused' ? (
                    <Text
                      style={styles.pausedMessage}
                      testID="orders-paused-message"
                    >
                      {strings.orders.servicePausedMessage}
                    </Text>
                  ) : null}

                  <Text style={[styles.heading, styles.sectionHeading]}>
                    {strings.orders.placedOrders}
                  </Text>

                  {ongoingOrders.length === 0 ? (
                    <CenteredState
                      emoji="🧾"
                      message={strings.orders.activeEmpty}
                      testID="orders-active-empty"
                    />
                  ) : (
                    <View style={styles.activeOrders}>
                      {ongoingOrders.map((order) => (
                        <OrderCard
                          key={order.orderId}
                          order={order}
                          showContact={false}
                        />
                      ))}
                    </View>
                  )}
                </>
              )}
            </ScrollView>
          </View>

          {webviewCheckout ? (
            <RazorpayWebViewCheckout
              session={webviewCheckout.session}
              onResult={handleWebViewResult}
            />
          ) : null}

          <PaymentResultPopup
            popup={paymentPopup}
            onClose={closePaymentPopup}
          />

          {Platform.OS === 'web' ? (
            <NotificationPermissionModal
              visible={notificationPopupVisible}
              onClose={() => setNotificationPopupVisible(false)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}
