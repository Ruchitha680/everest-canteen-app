import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { Text } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import type { Typography } from '../../theme/typography';

type AppTextVariant = keyof Typography['textStyles'];

interface AppTextProps {
  variant?: AppTextVariant;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
}

/**
 * Shared themed text primitive. Picks a typography text-style token and lets
 * callers layer extra style on top for one-off tweaks.
 */
export function AppText({
  variant = 'description',
  children,
  style,
  numberOfLines,
  testID,
}: AppTextProps) {
  const theme = useTheme();
  const variantStyle = useMemo(
    () => theme.typography.textStyles[variant],
    [theme, variant],
  );

  return (
    <Text
      style={[variantStyle, style]}
      numberOfLines={numberOfLines}
      testID={testID}
    >
      {children}
    </Text>
  );
}
