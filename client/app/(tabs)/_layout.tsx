import { memo, useMemo } from 'react';

import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { StatusBar } from 'expo-status-bar';

import { Tabs } from 'expo-router/js-tabs';

import { usePathname, useRouter } from 'expo-router';

import { useActiveColorScheme, useTheme } from '../../src/theme/ThemeProvider';

import { dimensions } from '../../src/theme/dimensions';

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

  
  
  
  const isKitchen = role === 'chef' && activeTab === 'orders';

  const ordersDot = !isKitchen && cart.hasItems;

  const ordersDotWarning = !isKitchen && hasUnavailable;

  const showStatusToggle = role === 'chef';

  
  
  
  
  const headerBackdrop =
    activeTab === 'orders' ? theme.colors.pageBg : theme.colors.surface;

  
  
  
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
