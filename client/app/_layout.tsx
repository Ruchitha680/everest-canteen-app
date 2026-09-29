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
import { FontDisplay } from 'expo-font';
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
import { FeatureFlagsProvider } from '../src/services/featureFlags/FeatureFlagsContext';
import { OfflineProvider } from '../src/features/offline/context/OfflineContext';
import { OfflineGate } from '../src/features/offline/components/OfflineGate/OfflineGate';
import { useFCMToken } from '../src/features/notifications/hooks/useFCMToken';
import {
  configureNotificationHandler,
  addNotificationListeners,
} from '../src/features/notifications/services/notificationHandler';

function NotificationBootstrap(): React.ReactElement {
  useEffect(() => {
    void configureNotificationHandler();

    const cleanup = addNotificationListeners((data) => {
      if (data?.type === 'open-orders') {
        router.push('/orders');
        return;
      }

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
                  {/* Must sit inside SessionProvider (declared further up the
                      tree) so the flag request can carry an auth token. */}
                  <FeatureFlagsProvider>
                    <OfflineGate>
                      <StatusBar style="light" />
                      <Stack screenOptions={{ headerShown: false }} />
                    </OfflineGate>
                  </FeatureFlagsProvider>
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
    Poppins_400Regular: {
      uri: Poppins_400Regular,
      display: FontDisplay.BLOCK,
    },
    Poppins_500Medium: {
      uri: Poppins_500Medium,
      display: FontDisplay.BLOCK,
    },
    Poppins_600SemiBold: {
      uri: Poppins_600SemiBold,
      display: FontDisplay.BLOCK,
    },
    Poppins_700Bold: {
      uri: Poppins_700Bold,
      display: FontDisplay.BLOCK,
    },
    Poppins_800ExtraBold: {
      uri: Poppins_800ExtraBold,
      display: FontDisplay.BLOCK,
    },
    MaterialSymbols_400Regular: {
      uri: MaterialSymbols_400Regular,
      display: FontDisplay.BLOCK,
    },
  });

  const colorScheme = useColorScheme();

  const [bootstrapScheme, setBootstrapScheme] = useState<ColorSchemeName>(() =>
    resolveBootstrapScheme(colorScheme),
  );

  const [didMount, setDidMount] = useState(false);

  const [webFontsReady, setWebFontsReady] = useState(
    () => Platform.OS !== 'web',
  );

  useEffect(() => {
    setBootstrapScheme(colorScheme ?? 'light');
  }, [colorScheme]);

  useEffect(() => {
    setDidMount(true);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || !fontsLoaded || webFontsReady) {
      return;
    }

    let isMounted = true;
    let attempts = 0;

    const release = (): void => {
      if (isMounted) {
        setWebFontsReady(true);
      }
    };

    const families = [
      'Poppins_400Regular',
      'Poppins_500Medium',
      'Poppins_600SemiBold',
      'Poppins_700Bold',
      'Poppins_800ExtraBold',
      'MaterialSymbols_400Regular',
    ];
    const familyNames = new Set(families);

    const fonts = typeof document !== 'undefined' ? document.fonts : null;
    if (!fonts) {
      release();
      return;
    }

    const forceBlockDisplay = (): void => {
      try {
        for (const sheet of document.styleSheets) {
          let rules: CSSRuleList | null = null;
          try {
            rules = sheet.cssRules;
          } catch {
            continue;
          }
          if (!rules) {
            continue;
          }
          for (const rule of rules) {
            if (!(rule instanceof CSSFontFaceRule)) {
              continue;
            }
            const family = rule.style.fontFamily.replace(/['"]/g, '');
            if (familyNames.has(family)) {
              rule.style.setProperty('font-display', 'block');
            }
          }
        }
      } catch {}
    };

    forceBlockDisplay();

    const allReady = (): boolean =>
      families.every((family) => {
        for (const fontFace of fonts) {
          if (
            fontFace.family.replace(/['"]/g, '') === family &&
            fontFace.status === 'loaded'
          ) {
            return true;
          }
        }
        return false;
      });

    if (allReady()) {
      release();
      return;
    }

    const specs = families.map((family) => `16px "${family}"`);

    void Promise.all(specs.map((spec) => fonts.load(spec)))
      .then(() => {
        if (isMounted) {
          setWebFontsReady(true);
        }
      })
      .catch(() => undefined);

    const timer = setInterval(() => {
      attempts += 1;
      if (allReady() || attempts >= 200) {
        clearInterval(timer);
        release();
      }
    }, 50);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [fontsLoaded, webFontsReady]);

  if (!fontsLoaded || !webFontsReady) {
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
