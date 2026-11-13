import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform, useColorScheme, type ColorSchemeName } from 'react-native';
import { buildAutofillResetCss } from './autofill';
import { getTheme, type Theme } from './theme';

const ThemeContext = createContext<Theme | undefined>(undefined);
const ActiveSchemeContext = createContext<ColorSchemeName | null>(null);
const DEFAULT_THEME = getTheme('light');

interface ThemeProviderProps {
  children: ReactNode;
  colorScheme?: ColorSchemeName | null;
  themeOverride?: Theme;
}

export function ThemeProvider({
  children,
  colorScheme,
  themeOverride,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [webScheme, setWebScheme] = useState<ColorSchemeName | null>(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return null;
    }
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setWebScheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handler);
    setWebScheme(mq.matches ? 'dark' : 'light');
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedScheme =
    colorScheme ?? (Platform.OS === 'web' ? webScheme : systemScheme);
  const activeScheme = resolvedScheme ?? systemScheme;
  const theme = useMemo(
    () => themeOverride ?? getTheme(activeScheme),
    [activeScheme, themeOverride],
  );

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }
    const style = document.createElement('style');
    style.textContent = buildAutofillResetCss(
      activeScheme === 'dark' ? 'dark' : 'light',
    );
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, [activeScheme]);

  return (
    <ThemeContext.Provider value={theme}>
      <ActiveSchemeContext.Provider value={activeScheme}>
        {children}
      </ActiveSchemeContext.Provider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return theme;
}

export function useThemeOrDefault(): Theme {
  return useContext(ThemeContext) ?? DEFAULT_THEME;
}

export function useActiveColorScheme(): ColorSchemeName | null {
  return useContext(ActiveSchemeContext);
}
