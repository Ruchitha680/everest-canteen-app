import './global.css';

import { useEffect } from 'react';
import { AppState, Platform, useColorScheme } from 'react-native';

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

import { buildAutofillResetCss } from '../src/theme/autofill';
import { ThemeProvider } from '../src/theme/ThemeProvider';
import { TooltipHostProvider } from '../src/components/Tooltip/context/TooltipHost';
import { ToastProvider } from '../src/features/toast/context/ToastContext';
import { SessionProvider } from '../src/features/auth/context/SessionContext';
import { CartProvider } from '../src/features/cart/context/CartContext';
import { CartWarningProvider } from '../src/features/cart/context/CartWarningContext';
import { CartMenuSync } from '../src/features/cart/context/CartMenuSync';
import { MenuDataProvider } from '../src/features/menu/context/MenuDataContext';
import { TicketsDataProvider } from '../src/features/tickets/context/TicketsDataContext';
import {
  requestDeviceNotificationPermission,
  useFCMToken,
} from '../src/features/notifications/hooks/useFCMToken';
import {
  configureNotificationHandler,
  addNotificationListeners,
} from '../src/features/notifications/services/notificationHandler';

function RootLayoutInner(): React.ReactElement {
  useFCMToken();

  useEffect(() => {
    // First-open prompt: ask for Android POST_NOTIFICATIONS before the user
    // signs in. The OS shows the dialog only while the verdict is still
    // NOT_DETERMINED, so later opens are no-ops. Token registration stays
    // gated behind authentication in useFCMToken(). The request also fires on
    // every transition to 'active', so a cold-start request that lands before
    // the Activity is fully resumed still gets a chance to prompt.
    void requestDeviceNotificationPermission();

    const appStateSubscription = AppState.addEventListener(
      'change',
      (state) => {
        if (state === 'active') {
          void requestDeviceNotificationPermission();
        }
      },
    );

    void configureNotificationHandler();

    const cleanup = addNotificationListeners(
      () => undefined,
      (data) => {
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
      },
    );

    return () => {
      appStateSubscription.remove();
      cleanup();
    };
  }, []);

  return (
    <ToastProvider>
      <CartProvider>
        <MenuDataProvider>
          <CartWarningProvider>
            <CartMenuSync />
            <TicketsDataProvider>
              <StatusBar style="light" />
              <Stack screenOptions={{ headerShown: false }} />
            </TicketsDataProvider>
          </CartWarningProvider>
        </MenuDataProvider>
      </CartProvider>
    </ToastProvider>
  );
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

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    const style = document.createElement('style');

    style.textContent = buildAutofillResetCss(
      colorScheme === 'dark' ? 'dark' : 'light',
    );

    document.head.appendChild(style);

    return () => {
      style.remove();
    };
  }, [colorScheme]);

  if (!fontsLoaded) {
    return null;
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
