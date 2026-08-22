import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { getTheme, type Theme } from './theme';

const ThemeContext = createContext<Theme | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
  colorScheme?: 'light' | 'dark' | null;
}

export function ThemeProvider({ children, colorScheme }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const activeScheme = colorScheme ?? systemScheme;
  const theme = useMemo(() => getTheme(activeScheme), [activeScheme]);

  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return theme;
}
