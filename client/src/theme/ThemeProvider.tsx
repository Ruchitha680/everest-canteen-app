import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme, type ColorSchemeName } from 'react-native';
import { getTheme, type Theme } from './theme';

const ThemeContext = createContext<Theme | undefined>(undefined);
const ActiveSchemeContext = createContext<ColorSchemeName | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
  colorScheme?: ColorSchemeName | null;
}

export function ThemeProvider({ children, colorScheme }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const activeScheme = colorScheme ?? systemScheme;
  const theme = useMemo(() => getTheme(activeScheme), [activeScheme]);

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

export function useActiveColorScheme(): ColorSchemeName | null {
  return useContext(ActiveSchemeContext);
}
