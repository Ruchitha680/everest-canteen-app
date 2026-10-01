import { memo, useMemo } from 'react';

import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { StatusBar } from 'expo-status-bar';

import { Tabs } from 'expo-router/js-tabs';

import { usePathname, useRouter } from 'expo-router';

import { useActiveColorScheme, useTheme } from '../../src/theme/ThemeProvider';

import { dimensions } from '../../src/theme/dimensions';

import { duration } from '../../src/theme/motion';

import { useSession } from '../../src/features/auth/context/SessionContext';

import { isRole } from '../../src/features/auth/types';

import { useCart } from '../../src/features/cart/context/CartContext';

import { useHasUnavailableInCart } from '../../src/features/cart/hooks/useHasUnavailableInCart';

import { useMenuData } from '../../src/features/menu/context/MenuDataContext';

import { usePaymentLock } from '../../src/features/orders/context/PaymentLockContext';

import { AppHeader } from '../../src/features/menu/components/AppHeader/AppHeader';

import { BottomTabBar } from '../../src/features/menu/components/BottomTabBar/BottomTabBar';

import type { MenuTab } from '../../src/features/menu/types';

function tabForPath(pathname: string): MenuTab {
  if (pathname === '/orders' || pathname === '/kitchen') {
    return 'orders';
  }

  if (pathname === '/tickets') {
    return 'tickets';
  }

  return 'menu';
}

/**
 * The tab navigator takes no props and never needs to re-render when the shell
 * above it does (cart, service status, focus changes). Screen content updates
 * arrive through the contexts the screens consume themselves. The per-screen
 * `sceneStyle` prop themes the react-navigation scene container that wraps
 * each tab's content, so a reload never exposes the navigator's default white
 * background below the header while content is still mounting.
 */
const TabsNavigator = memo(function TabsNavigator({
  sceneStyle,
}: {
  sceneStyle: Record<MenuTab, import('react-native').ViewStyle>;
}) {
  return (
    <Tabs
      initialRouteName="menu"
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.hiddenTabBar,
        // A plain cross-fade. The default is 'none', which reads as a hard cut
        // when the focused scene swaps; sliding would imply the tabs are
        // siblings in a stack, which they are not.
        animation: 'fade',
        transitionSpec: {
          animation: 'timing',
          config: { duration: duration.medium1 },
        },
      }}
    >
      <Tabs.Screen name="menu" options={{ sceneStyle: sceneStyle.menu }} />
      <Tabs.Screen name="orders" options={{ sceneStyle: sceneStyle.orders }} />
      <Tabs.Screen
        name="tickets"
        options={{ sceneStyle: sceneStyle.tickets }}
      />
    </Tabs>
  );
});

/**
 * Only re-render the shared header when something it actually paints changes.
 * The onSelectTab/onToggleStatus callbacks are rebuilt on every parent render,
 * so they are deliberately excluded — any state they depend on (activeTab,
 * status, ...) is also a visual prop and triggers a re-render itself.
 */
const MemoizedAppHeader = memo(
  AppHeader,
  (
    prev: React.ComponentProps<typeof AppHeader>,
    next: React.ComponentProps<typeof AppHeader>,
  ) =>
    prev.role === next.role &&
    prev.userEmail === next.userEmail &&
    prev.isCompact === next.isCompact &&
    prev.activeTab === next.activeTab &&
    prev.ordersDot === next.ordersDot &&
    prev.ordersDotWarning === next.ordersDotWarning &&
    prev.status === next.status &&
    prev.isSavingStatus === next.isSavingStatus &&
    prev.disabled === next.disabled,
);

const MemoizedBottomTabBar = memo(
  BottomTabBar,
  (
    prev: React.ComponentProps<typeof BottomTabBar>,
    next: React.ComponentProps<typeof BottomTabBar>,
  ) =>
    prev.activeTab === next.activeTab &&
    prev.ordersDot === next.ordersDot &&
    prev.ordersDotWarning === next.ordersDotWarning &&
    prev.disabled === next.disabled,
);

/**
 * Persistent tab shell (spec 010): /menu, /orders and /tickets live in one
 * always-mounted bottom-tab navigator. The AppHeader + bottom bar hang off
 * this layout — a single shared instance — so switching tabs never remounts
 * or re-renders the shell; only the focused tab's content swaps. The native
 * tab bar is hidden because the app draws its own BottomTabBar.
 */
export default function TabsLayout() {
  const session = useSession();

  const router = useRouter();

  const pathname = usePathname();

  const theme = useTheme();

  const { width } = useWindowDimensions();

  const isCompact = width <= dimensions.mobileMaxWidth;

  const role = isRole(session.role) ? session.role : 'user';

  const activeTab = tabForPath(pathname);

  const cart = useCart();

  const hasUnavailable = useHasUnavailableInCart();

  const { status, isSavingStatus, toggleStatus } = useMenuData();

  const { isLocked } = usePaymentLock();

  const colorScheme = useActiveColorScheme();

  // The chef's "orders" tab is the kitchen screen; mirror the original
  // per-screen wiring so the cart badge/status toggle only appear where
  // they did before this layout was introduced.
  const isKitchen = role === 'chef' && activeTab === 'orders';

  const ordersDot = !isKitchen && cart.hasItems;

  const ordersDotWarning = !isKitchen && hasUnavailable;

  const showStatusToggle = role === 'chef';

  // The shared header has no backdrop of its own; it used to sit on each
  // screen's themed page background. Restore that per-tab backdrop here so
  // the header area still follows the theme (menu/tickets = surface,
  // orders/kitchen = pageBg).
  const headerBackdrop =
    activeTab === 'orders' ? theme.colors.pageBg : theme.colors.surface;

  // The tab scene container (the box between the header and the bottom bar)
  // must match the same themed background or a reload flashes the navigator's
  // default white before each screen paints its own background.
  const sceneStyle = useMemo(
    () => ({
      menu: { backgroundColor: theme.colors.surface },
      orders: { backgroundColor: theme.colors.pageBg },
      tickets: { backgroundColor: theme.colors.surface },
    }),
    [theme.colors.surface, theme.colors.pageBg],
  );

  function handleSelectTab(tab: MenuTab): void {
    if (tab === activeTab) {
      return;
    }

    // The /menu and /tickets gates validate the role search param and
    // redirect (mount) a fresh screen when it is missing, so every tab
    // switch must carry it or the tab content remounts. See
    // app/(tabs)/menu.tsx and app/(tabs)/tickets.tsx.
    router.navigate(`/${tab}?role=${role}`);
  }

  return (
    <View style={[styles.root, { backgroundColor: headerBackdrop }]}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />

      <MemoizedAppHeader
        role={role}
        userEmail={session.user?.email}
        isCompact={isCompact}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        ordersDot={ordersDot}
        ordersDotWarning={ordersDotWarning}
        status={showStatusToggle ? status : undefined}
        isSavingStatus={showStatusToggle ? isSavingStatus : false}
        onToggleStatus={toggleStatus}
        disabled={isLocked}
      />

      <View style={styles.content}>
        <TabsNavigator sceneStyle={sceneStyle} />
      </View>

      {isCompact ? (
        <MemoizedBottomTabBar
          activeTab={activeTab}
          onSelect={handleSelectTab}
          ordersDot={ordersDot}
          ordersDotWarning={ordersDotWarning}
          disabled={isLocked}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },

  content: {
    flex: 1,
  },

  hiddenTabBar: {
    display: 'none',
  },
});
