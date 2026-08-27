import './global.css';

import { useEffect } from 'react';
import { Platform, useColorScheme } from 'react-native';

import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { RobotoSlab_700Bold } from '@expo-google-fonts/roboto-slab';
import {
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
} from '@expo-google-fonts/nunito';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { Stack } from 'expo-router';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { buildAutofillResetCss } from '../src/theme/autofill';
import { ThemeProvider } from '../src/theme/ThemeProvider';
import { ToastProvider } from '../src/features/toast/context/ToastContext';
import { SessionProvider } from '../src/features/auth/context/SessionContext';
import { CartProvider } from '../src/features/cart/context/CartContext';
import { CartWarningProvider } from '../src/features/cart/context/CartWarningContext';
import { CartMenuSync } from '../src/features/cart/context/CartMenuSync';
import { MenuDataProvider } from '../src/features/menu/context/MenuDataContext';
import { TicketsDataProvider } from '../src/features/tickets/context/TicketsDataContext';
import { useFCMToken } from '../src/features/notifications/hooks/useFCMToken';
import {
  configureNotificationHandler,
  addNotificationListeners,
} from '../src/features/notifications/services/notificationHandler';

function RootLayoutInner(): React.ReactElement {
  useFCMToken();

  useEffect(() => {
    configureNotificationHandler();

    const cleanup = addNotificationListeners(
      (notification) => {
        console.log(
          '[Notification] Foreground notification received:',
          notification,
        );
      },
      (response) => {
        console.log('[Notification] Notification tapped:', response);
      },
    );

    return cleanup;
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
    PlayfairDisplay_700Bold,
    RobotoSlab_700Bold,
    Nunito_400Regular,
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    MaterialSymbols_400Regular,
  });

  const colorScheme = useColorScheme();

  useEffect(() => {
    if (Platform.OS !== 'web') {
      const sub = Linking.addEventListener('url', (e) => {
        console.warn('[DEEPLINK-DEBUG] RN url event:', e?.url);
      });
      Linking.getInitialURL().then((u) =>
        console.warn('[DEEPLINK-DEBUG] initialURL:', u),
      );
      return () => sub.remove();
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
        <SessionProvider>
          <RootLayoutInner />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
