import './global.css';
import '../src/features/install/services/installPrompt';

import { useEffect, useState } from 'react';
import {
  Appearance,
  Platform,
  useColorScheme,
  type ColorSchemeName,
} from 'react-native';

import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import {
  Fraunces_400Regular,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import { useFonts } from 'expo-font';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import {
  Feather,
  MaterialCommunityIcons,
  MaterialIcons,
} from '@expo/vector-icons';
import { FontDisplay } from 'expo-font';
import { Stack, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { SplashView } from '../src/components/SplashScreen/SplashView';
import { TooltipHostProvider } from '../src/components/Tooltip/context/TooltipHost';
import { ToastProvider } from '../src/features/toast/context/ToastContext';
import {
  SessionProvider,
  useSession,
} from '../src/features/auth/context/SessionContext';
import { CartProvider } from '../src/features/cart/context/CartContext';
import { CartWarningProvider } from '../src/features/cart/context/CartWarningContext';
import { CartMenuSync } from '../src/features/cart/context/CartMenuSync';
import { PaymentLockProvider } from '../src/features/orders/context/PaymentLockContext';
import { MenuDataProvider } from '../src/features/menu/context/MenuDataContext';
import { TicketsDataProvider } from '../src/features/tickets/context/TicketsDataContext';
import { FeatureFlagsProvider } from '../src/services/featureFlags/FeatureFlagsContext';
import { OfflineProvider } from '../src/features/offline/context/OfflineContext';
import { OfflineGate } from '../src/features/offline/components/OfflineGate/OfflineGate';
import {
  requestDeviceNotificationPermission,
  useFCMToken,
} from '../src/features/notifications/hooks/useFCMToken';
import { claimAndroidNotificationLaunchPrompt } from '../src/features/profile/services/notificationPreference';
import {
  configureNotificationHandler,
  addNotificationListeners,
} from '../src/features/notifications/services/notificationHandler';

const WEB_FONT_FAMILIES = [
  'Fraunces_400Regular',
  'Fraunces_500Medium',
  'Fraunces_600SemiBold',
  'Fraunces_700Bold',
  'Outfit_400Regular',
  'Outfit_500Medium',
  'Outfit_600SemiBold',
  'Outfit_700Bold',
  'MaterialSymbols_400Regular',
  'feather',
  'material',
  'material-community',
] as const;

const WEB_FONT_WEIGHTS = [400, 500, 600, 700] as const;

function loadWebFontFamilies(fonts: FontFaceSet): void {
  for (const family of WEB_FONT_FAMILIES) {
    for (const weight of WEB_FONT_WEIGHTS) {
      void fonts.load(`${weight} 1rem "${family}"`).catch(() => undefined);
    }
  }
}

function areWebFontsReady(fonts: FontFaceSet): boolean {
  return WEB_FONT_FAMILIES.every((family) =>
    fonts.check(`400 1rem "${family}"`),
  );
}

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

  const { isLoading: sessionLoading } = useSession();
  const pathname = usePathname();
  const theme = useTheme();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }
    document.getElementById('e-canteen-splash')?.setAttribute('hidden', '');
    document.body.setAttribute('data-e-canteen-hydrated', '');
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    let cancelled = false;

    void (async () => {
      if (!(await claimAndroidNotificationLaunchPrompt()) || cancelled) {
        return;
      }

      await requestDeviceNotificationPermission();
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <OfflineProvider>
      <ToastProvider>
        <CartProvider>
          <MenuDataProvider waitForSession={sessionLoading}>
            <CartWarningProvider>
              <PaymentLockProvider>
                <CartMenuSync />
                <TicketsDataProvider
                  enabled={!sessionLoading && pathname === '/tickets'}
                >
                  <NotificationBootstrap />

                  <FeatureFlagsProvider>
                    <OfflineGate>
                      <StatusBar style="light" />
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          contentStyle: {
                            backgroundColor: theme.colors.surface,
                          },
                          ...(Platform.OS === 'web'
                            ? { animation: 'none' as const }
                            : {}),
                        }}
                      />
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
    } catch {
      return Appearance.getColorScheme() ?? systemScheme ?? 'light';
    }
  }

  return Appearance.getColorScheme() ?? systemScheme ?? 'light';
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    ...Feather.font,
    ...MaterialIcons.font,
    ...MaterialCommunityIcons.font,
    Fraunces_400Regular: {
      uri: Fraunces_400Regular,
      display: FontDisplay.BLOCK,
    },
    Fraunces_500Medium: {
      uri: Fraunces_500Medium,
      display: FontDisplay.BLOCK,
    },
    Fraunces_600SemiBold: {
      uri: Fraunces_600SemiBold,
      display: FontDisplay.BLOCK,
    },
    Fraunces_700Bold: {
      uri: Fraunces_700Bold,
      display: FontDisplay.BLOCK,
    },
    Outfit_400Regular: {
      uri: Outfit_400Regular,
      display: FontDisplay.BLOCK,
    },
    Outfit_500Medium: {
      uri: Outfit_500Medium,
      display: FontDisplay.BLOCK,
    },
    Outfit_600SemiBold: {
      uri: Outfit_600SemiBold,
      display: FontDisplay.BLOCK,
    },
    Outfit_700Bold: {
      uri: Outfit_700Bold,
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

    const families = WEB_FONT_FAMILIES;
    const familyNames = new Set<string>(families);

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
      } catch {
        return;
      }
    };

    forceBlockDisplay();

    const allReady = (): boolean => areWebFontsReady(fonts);

    if (allReady()) {
      release();
      return;
    }

    loadWebFontFamilies(fonts);

    const timer = setInterval(() => {
      attempts += 1;
      if (allReady()) {
        clearInterval(timer);
        release();
        return;
      }

      if (attempts % 20 === 0) {
        loadWebFontFamilies(fonts);
      }
      if (attempts >= 400) {
        clearInterval(timer);
        release();
      }
    }, 50);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [fontsLoaded, webFontsReady]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !fontsLoaded || !webFontsReady) {
      return undefined;
    }
    const fonts = typeof document !== 'undefined' ? document.fonts : null;
    if (!fonts) {
      return undefined;
    }

    const repair = (): void => {
      if (!areWebFontsReady(fonts)) {
        loadWebFontFamilies(fonts);
      }
    };

    fonts.addEventListener('loadingdone', repair);
    fonts.addEventListener('loadingerror', repair);
    const heartbeat = setInterval(repair, 1500);

    return () => {
      fonts.removeEventListener('loadingdone', repair);
      fonts.removeEventListener('loadingerror', repair);
      clearInterval(heartbeat);
    };
  }, [fontsLoaded, webFontsReady]);

  if (Platform.OS !== 'web' && (!fontsLoaded || !webFontsReady)) {
    if (!didMount) return null;
    return (
      <ThemeProvider colorScheme={bootstrapScheme}>
        <SplashView />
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
