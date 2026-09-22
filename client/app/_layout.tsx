import './global.css';

import { useEffect, useState } from 'react';
import {
  AppState,
  Platform,
  useColorScheme,
  type ColorSchemeName,
} from 'react-native';

import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { LoadingScreen } from '../src/components/LoadingScreen/LoadingScreen';
import { TooltipHostProvider } from '../src/components/Tooltip/context/TooltipHost';
import { ToastProvider } from '../src/features/toast/context/ToastContext';
import { SessionProvider } from '../src/features/auth/context/SessionContext';
import { CartProvider } from '../src/features/cart/context/CartContext';
import { CartWarningProvider } from '../src/features/cart/context/CartWarningContext';
import { CartMenuSync } from '../src/features/cart/context/CartMenuSync';
import { PaymentLockProvider } from '../src/features/orders/context/PaymentLockContext';
import { MenuDataProvider } from '../src/features/menu/context/MenuDataContext';
import { TicketsDataProvider } from '../src/features/tickets/context/TicketsDataContext';
import { OfflineProvider } from '../src/features/offline/context/OfflineContext';
import { OfflineGate } from '../src/features/offline/components/OfflineGate/OfflineGate';
import { useFCMToken } from '../src/features/notifications/hooks/useFCMToken';
import {
  configureNotificationHandler,
  addNotificationListeners,
} from '../src/features/notifications/services/notificationHandler';

/**
 * Wires the push stack once: registers the OS notification handlers so every
 * foreground message surfaces as a system popup (web browser notification or
 * Android Notifee), and routes taps to the matching ticket screen.
 */
function NotificationBootstrap(): React.ReactElement {
  useEffect(() => {
    void configureNotificationHandler();

    const cleanup = addNotificationListeners((data) => {
      const ticketId =
        typeof data?.ticketId === 'string' ? data.ticketId : undefined;

      if (!ticketId) {
        return;
      }

      const params: Record<string, string> = { ticketId };

      if (data?.type === 'ticket-resolved') {
        params.tab = 'resolved';
      }

      router.push({ pathname: '/tickets', params });
    });

    return () => {
      cleanup();
    };
  }, []);

  return <></>;
}

function RootLayoutInner(): React.ReactElement {
  useFCMToken();

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    void (async () => {
      const { requestDeviceNotificationPermission } =
        await import('../src/features/notifications/hooks/useFCMToken');

      void requestDeviceNotificationPermission();
    })();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void (async () => {
          const { requestDeviceNotificationPermission } =
            await import('../src/features/notifications/hooks/useFCMToken');

          void requestDeviceNotificationPermission();
        })();
      }
    });

    return () => subscription.remove();
  }, []);

  return (
    <OfflineProvider>
      <ToastProvider>
        <CartProvider>
          <MenuDataProvider>
            <CartWarningProvider>
              <PaymentLockProvider>
                <CartMenuSync />
                <TicketsDataProvider>
                  <NotificationBootstrap />
                  <OfflineGate>
                    <StatusBar style="light" />
                    <Stack screenOptions={{ headerShown: false }} />
                  </OfflineGate>
                </TicketsDataProvider>
              </PaymentLockProvider>
            </CartWarningProvider>
          </MenuDataProvider>
        </CartProvider>
      </ToastProvider>
    </OfflineProvider>
  );
}

function resolveBootstrapScheme(
  systemScheme: ColorSchemeName | null,
): ColorSchemeName {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } catch {}
  }

  return systemScheme ?? 'light';
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
    MaterialSymbols_400Regular,
  });

  const colorScheme = useColorScheme();

  const [bootstrapScheme, setBootstrapScheme] = useState<ColorSchemeName>(() =>
    resolveBootstrapScheme(colorScheme),
  );

  const [didMount, setDidMount] = useState(false);

  useEffect(() => {
    setBootstrapScheme(colorScheme ?? 'light');
  }, [colorScheme]);

  useEffect(() => {
    setDidMount(true);
  }, []);

  if (!fontsLoaded) {
    if (!didMount) {
      return null;
    }

    return (
      <ThemeProvider colorScheme={bootstrapScheme}>
        <LoadingScreen />
      </ThemeProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <TooltipHostProvider>
          <SessionProvider>
            <RootLayoutInner />
          </SessionProvider>
        </TooltipHostProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
