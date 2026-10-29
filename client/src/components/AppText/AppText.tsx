import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, TextProps, TextStyle } from 'react-native';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';

import { useThemeOrDefault } from '../../theme/ThemeProvider';
import type { Typography } from '../../theme/typography';

type AppTextVariant = keyof Typography['textStyles'];

interface AppTextProps extends Omit<TextProps, 'children' | 'style'> {
  variant?: AppTextVariant;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
  allowFontScaling?: boolean;
}

export function AppText({
  variant = 'description',
  children,
  style,
  numberOfLines,
  testID,
  allowFontScaling = true,
  ...textProps
}: AppTextProps) {
  const theme = useThemeOrDefault();
  const { width } = useWindowDimensions();
  const customStyle = StyleSheet.flatten(style);
  const variantStyle = useMemo(
    () =>
      variant === 'screenTitle' && width > 900
        ? theme.typography.textStyles.screenTitleWide
        : theme.typography.textStyles[variant],
    [theme, variant, width],
  );
  const fontSize = customStyle?.fontSize ?? variantStyle.fontSize;
  const size = ([12, 14, 16, 18, 20, 24, 28, 32, 40, 48] as const).find(
    (candidate) => candidate === fontSize,
  );
  const lineHeight =
    customStyle?.lineHeight ??
    (size === undefined
      ? Math.ceil(Number(fontSize ?? 14) * 1.4)
      : theme.typography.lineHeight[size]);
  const textStyle = Array.isArray(style)
    ? [variantStyle, { lineHeight }, ...style]
    : StyleSheet.flatten([variantStyle, { lineHeight }, style]);

  return (
    <Text
      style={textStyle}
      numberOfLines={numberOfLines}
      allowFontScaling={allowFontScaling}
      testID={testID}
      {...textProps}
    >
      {children}
    </Text>
  );
}
