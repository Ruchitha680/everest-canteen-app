import { useColorScheme } from 'react-native';
import { colors, type Palette } from '../theme/colors';

export function useThemeColors(): Palette {
  const scheme = useColorScheme();
  return scheme === 'dark' ? colors.dark : colors.light;
}
