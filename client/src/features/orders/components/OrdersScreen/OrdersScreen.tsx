import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useCart } from '../../../cart/context/CartContext';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { AppHeader } from '../../../menu/components/AppHeader/AppHeader';
import { BottomTabBar } from '../../../menu/components/BottomTabBar/BottomTabBar';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { FoodImage } from '../../../menu/components/FoodImage/FoodImage';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { OrderCard } from '../OrderCard/OrderCard';
import type { OrderSummary } from '../../types';
import { listOrders } from '../../services/ordersApi';
import {
  loadUserOrders,
  subscribeToUserOrders,
} from '../../services/userOrdersStorage';
import {
  confirmAndCreateOrder,
  createCheckoutSession,
} from '../../../payments/services/paymentsApi';
import { setCart } from '../../../cart/services/cartApi';
import { openCheckout } from '../../../payments/services/razorpayCheckout';
import { RazorpayWebViewCheckout } from '../../../payments/components/RazorpayWebViewCheckout/RazorpayWebViewCheckout';
import type { CheckoutResult, CheckoutSession } from '../../../payments/types';
import {
  createSegmentOverrides,
  createStepperOverrides,
  createStyles,
} from './OrdersScreen.styles';

type StatusTab = 'ongoing' | 'delivered';

const STATUS_TABS: StatusTab[] = ['ongoing', 'delivered'];

export function OrdersScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const styles = createStyles(theme, isCompact);
  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);
  const stepperStyles = useMemo(() => createStepperOverrides(theme), [theme]);
  const router = useRouter();
  const cart = useCart();
  const { items } = useMenuData();
  const [statusTab, setStatusTab] = useState<StatusTab>('ongoing');
  const [placing, setPlacing] = useState(false);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [webviewCheckout, setWebviewCheckout] = useState<{
    session: CheckoutSession;
    resolve: (result: CheckoutResult) => void;
  } | null>(null);
  const webviewResolveRef = useRef<((result: CheckoutResult) => void) | null>(
    null,
  );

  const [ordersRefresh, setOrdersRefresh] = useState(0);

  /**
   * Live status sync (spec 009 US3): a shared-channel subscription keeps
   * the history fresh; the authenticated fetch below stays as the
   * reconnect refresh + payment-success bump.
   */
  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      void loadUserOrders().then((cached) => {
        if (mounted && cached) {
          setOrders(cached);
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
  }, [session]);

  // Ongoing = still being prepared; Delivered = chef completed, newest first.
  const ongoingOrders = useMemo(
    () => orders.filter((order) => order.status === 'Confirmed'),
    [orders],
  );
  const doneOrders = useMemo(() => {
    const completed = orders.filter((order) => order.status === 'Done');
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
            return item && qty > 0
              ? {
                  id: itemId,
                  name: item.name,
                  price: item.price,
                  imageUrl: item.imageUrl,
                  qty,
                }
              : null;
          })
          .filter((line): line is NonNullable<typeof line> => line !== null)
      : [];

  const totals = useMemo(() => {
    const totalItems = lines.reduce((sum, line) => sum + line.qty, 0);
    const amount = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
    const countLabel =
      totalItems === 1
        ? strings.orders.itemsCountOne.replace('{count}', '1')
        : strings.orders.itemsCountOther.replace('{count}', String(totalItems));
    return { totalItems, formattedTotal: `₹${amount.toFixed(2)}`, countLabel };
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
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [statusTab, session, ordersRefresh]);

  const handleWebViewResult = useCallback((result: CheckoutResult) => {
    webviewResolveRef.current?.(result);
    webviewResolveRef.current = null;
    setWebviewCheckout(null);
  }, []);

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }
  const role = session.role;

  function handleTabSelect(tab: 'menu' | 'orders' | 'tickets'): void {
    if (tab === 'orders') {
      return;
    }
    router.push(`/${tab}`);
  }

  async function handlePlaceOrder(): Promise<void> {
    if (placing || totals.totalItems === 0) {
      return;
    }
    setPlacing(true);
    try {
      const token = await session.getIdToken();
      if (!token) {
        Alert.alert(strings.payments.signInRequired);
        return;
      }
      let checkoutSession;
      try {
        checkoutSession = await createCheckoutSession(
          lines.map((line) => ({ itemId: line.id, quantity: line.qty })),
          token,
        );
      } catch {
        Alert.alert(strings.payments.checkoutFailed);
        return;
      }

      let result: CheckoutResult;
      if (Platform.OS === 'android') {
        result = await new Promise<CheckoutResult>((resolve) => {
          webviewResolveRef.current = resolve;
          setWebviewCheckout({ session: checkoutSession, resolve });
        });
        setWebviewCheckout(null);
        webviewResolveRef.current = null;
      } else {
        result = await openCheckout(checkoutSession);
      }

      if (result.kind === 'cancelled') {
        Alert.alert(strings.payments.paymentCancelled);
        return;
      }
      if (result.kind === 'failed') {
        Alert.alert(result.message || strings.payments.paymentFailed);
        return;
      }
      try {
        await setCart(cart.quantities);
        await confirmAndCreateOrder(result.confirmation, token);
      } catch {
        Alert.alert(strings.payments.orderNotConfirmed);
        return;
      }
      cart.reset();
      setOrdersRefresh((count) => count + 1);
    } finally {
      setPlacing(false);
    }
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        role={role}
        isCompact={isCompact}
        activeTab="orders"
        onSelectTab={handleTabSelect}
        ordersDot={cart.hasItems}
      />

      <View style={styles.body}>
        <SegmentedToggle
          options={STATUS_TABS.map((tab) => ({
            key: tab,
            label: strings.orders[tab],
          }))}
          activeKey={statusTab}
          onChange={(key) => setStatusTab(key as StatusTab)}
          styleOverrides={segmentStyles}
          testIDPrefix="status-tab"
        />

        {statusTab === 'delivered' ? (
          <ScrollView style={styles.list} testID="orders-delivered-list">
            <Text style={styles.heading} testID="orders-delivered-heading">
              {strings.orders.delivered}
            </Text>
            {doneOrders.length === 0 ? (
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
                  <OrderCard key={order.orderId} order={order} />
                ))}
              </View>
            )}
          </ScrollView>
        ) : (
          <ScrollView style={styles.list} testID="orders-history-list">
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
                  testID="orders-empty-icon"
                />
                <Text style={styles.emptyText}>{strings.orders.empty}</Text>
              </View>
            ) : (
              <>
                <View style={styles.bigCard}>
                  {lines.map((line, index) => (
                    <View
                      key={line.id}
                      testID={`order-line-${line.id}`}
                      style={[
                        styles.lineRow,
                        index < lines.length - 1 && styles.lineDivider,
                      ]}
                    >
                      <View style={styles.imageBox}>
                        <FoodImage uri={line.imageUrl} label={line.name} />
                      </View>
                      <View style={styles.lineInfo}>
                        <Text style={styles.name}>{line.name}</Text>
                        <Text style={styles.price}>{`₹${line.price}`}</Text>
                      </View>
                      <QuantityStepper
                        quantity={line.qty}
                        onIncrement={() => cart.increment(line.id)}
                        onDecrement={() => cart.decrement(line.id)}
                        styleOverrides={stepperStyles}
                        testID={`cart-stepper-${line.id}`}
                      />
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
                          size={20}
                          color={theme.colors.muted}
                        />
                      </Pressable>
                    </View>
                  ))}
                  <View style={styles.totalBand}>
                    <Text style={styles.totalLabel}>
                      {`${strings.orders.totalLabel} · ${totals.countLabel}`}
                    </Text>
                    <Text style={styles.totalValue} testID="orders-grand-total">
                      {totals.formattedTotal}
                    </Text>
                  </View>
                  <View style={styles.placeOrderArea}>
                    <Pressable
                      testID="place-order-button"
                      onPress={() => {
                        void handlePlaceOrder();
                      }}
                      disabled={totals.totalItems === 0 || placing}
                      accessibilityRole="button"
                      accessibilityLabel={`${strings.orders.placeOrder} · ${totals.formattedTotal}`}
                      accessibilityState={{
                        disabled: totals.totalItems === 0 || placing,
                      }}
                      style={(state) => {
                        const { pressed, hovered } = state as typeof state & {
                          hovered?: boolean;
                        };
                        return [
                          styles.placeOrderButton,
                          (hovered || pressed) &&
                            styles.placeOrderButtonHovered,
                          totals.totalItems === 0 &&
                            styles.placeOrderButtonDisabled,
                        ];
                      }}
                    >
                      <Text
                        style={styles.placeOrderLabel}
                        testID="place-order-label"
                      >
                        {`${strings.orders.placeOrder} · ${totals.formattedTotal}`}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </>
            )}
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
                  <OrderCard key={order.orderId} order={order} />
                ))}
              </View>
            )}
          </ScrollView>
        )}
      </View>

      {isCompact ? (
        <View style={styles.bottomBar}>
          <BottomTabBar
            activeTab="orders"
            onSelect={(tab) =>
              handleTabSelect(tab as 'menu' | 'orders' | 'tickets')
            }
            ordersDot={cart.hasItems}
          />
        </View>
      ) : null}

      {webviewCheckout && (
        <RazorpayWebViewCheckout
          session={webviewCheckout.session}
          onResult={handleWebViewResult}
        />
      )}
    </View>
  );
}
