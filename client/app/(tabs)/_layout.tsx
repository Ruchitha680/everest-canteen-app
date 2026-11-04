import { memo, useMemo } from 'react';

import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { StatusBar } from 'expo-status-bar';

import { Tabs } from 'expo-router/js-tabs';

import { usePathname, useRouter } from 'expo-router';

import {
  ThemeProvider,
  useActiveColorScheme,
  useTheme,
} from '../../src/theme/ThemeProvider';

import { dimensions } from '../../src/theme/dimensions';

import { duration } from '../../src/theme/motion';

import { useSession } from '../../src/features/auth/context/SessionContext';

import { isRole } from '../../src/features/auth/types';

import { useMenuData } from '../../src/features/menu/context/MenuDataContext';

import { usePaymentLock } from '../../src/features/orders/context/PaymentLockContext';

import { useOngoingOrderCount } from '../../src/features/orders/hooks/useOngoingOrderCount';

import { AppHeader } from '../../src/features/menu/components/AppHeader/AppHeader';

import { BottomTabBar } from '../../src/features/menu/components/BottomTabBar/BottomTabBar';
import { chefMenuTheme } from '../../src/features/menu/theme/chefMenuTheme';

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
    prev.status === next.status &&
    prev.isSavingStatus === next.isSavingStatus &&
    prev.ordersCount === next.ordersCount &&
    prev.disabled === next.disabled,
);

const MemoizedBottomTabBar = memo(
  BottomTabBar,
  (
    prev: React.ComponentProps<typeof BottomTabBar>,
    next: React.ComponentProps<typeof BottomTabBar>,
  ) =>
    prev.activeTab === next.activeTab &&
    prev.ordersCount === next.ordersCount &&
    prev.disabled === next.disabled,
);

export default function TabsLayout() {
  const session = useSession();

  const router = useRouter();

  const pathname = usePathname();

  const theme = useTheme();

  const { width } = useWindowDimensions();

  const isCompact = width <= dimensions.mobileMaxWidth;

  const role = isRole(session.role) ? session.role : 'user';

  const activeTab = tabForPath(pathname);

  const { status, isSavingStatus, toggleStatus } = useMenuData();

  const { isLocked } = usePaymentLock();

  const ongoingOrderCount = useOngoingOrderCount();

  const colorScheme = useActiveColorScheme();

  const isChef = role === 'chef';

  const showStatusToggle = isChef;

  const ordersCount = isChef ? 0 : ongoingOrderCount;

  const shellTheme = isChef ? chefMenuTheme : theme;

  const shellScheme = isChef ? 'dark' : colorScheme;

  // The shared header has no backdrop of its own; it used to sit on each
  // screen's themed page background. Restore that per-tab backdrop here so
  // the header area still follows the theme (menu/tickets = surface,
  // orders/kitchen = pageBg).
  const headerBackdrop = isChef
    ? shellTheme.colors.surface
    : activeTab === 'orders'
      ? theme.colors.pageBg
      : theme.colors.surface;

  const sceneStyle = useMemo(
    () => ({
      menu: { backgroundColor: shellTheme.colors.surface },
      orders: { backgroundColor: theme.colors.pageBg },
      tickets: { backgroundColor: theme.colors.surface },
    }),
    [shellTheme.colors.surface, theme.colors.surface, theme.colors.pageBg],
  );

  function handleSelectTab(tab: MenuTab): void {
    if (tab === activeTab) {
      return;
    }

    router.navigate(`/${tab}?role=${role}`);
  }

  return (
    <View style={[styles.root, { backgroundColor: headerBackdrop }]}>
      <StatusBar style={shellScheme === 'dark' ? 'light' : 'dark'} />

      <ThemeProvider
        colorScheme={shellScheme}
        themeOverride={isChef ? chefMenuTheme : undefined}
      >
        <MemoizedAppHeader
          role={role}
          userEmail={session.user?.email}
          isCompact={isCompact}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          status={showStatusToggle ? status : undefined}
          isSavingStatus={showStatusToggle ? isSavingStatus : false}
          onToggleStatus={toggleStatus}
          ordersCount={ordersCount}
          disabled={isLocked}
        />
      </ThemeProvider>

      <View style={styles.content}>
        <TabsNavigator sceneStyle={sceneStyle} />
      </View>

      {isCompact ? (
        <MemoizedBottomTabBar
          activeTab={activeTab}
          onSelect={handleSelectTab}
          ordersCount={ordersCount}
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
