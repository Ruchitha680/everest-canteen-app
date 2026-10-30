import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, TextProps, TextStyle } from 'react-native';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';

import { useThemeOrDefault } from '../../theme/ThemeProvider';
import {
  SCREEN_TITLE_WIDE_BREAKPOINT,
  type Typography,
} from '../../theme/typography';

export type AppTextVariant = keyof Typography['textStyles'];

interface AppTextProps extends Omit<TextProps, 'children' | 'style'> {
  variant?: AppTextVariant;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
  allowFontScaling?: boolean;
}

interface ResolveAppTextStyleParams {
  variantStyle: TextStyle;
  override?: StyleProp<TextStyle>;
  lineHeightFor: (fontSize: number) => number;
}

export function resolveAppTextStyle({
  variantStyle,
  override,
  lineHeightFor,
}: ResolveAppTextStyleParams): TextStyle {
  const overrideStyle = StyleSheet.flatten(override) ?? {};
  const fontSize = overrideStyle.fontSize ?? variantStyle.fontSize ?? 14;

  return {
    ...variantStyle,
    ...overrideStyle,
    lineHeight: overrideStyle.lineHeight ?? lineHeightFor(Number(fontSize)),
  };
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
  const variantStyle = useMemo(
    () =>
      variant === 'screenTitle' && width >= SCREEN_TITLE_WIDE_BREAKPOINT
        ? theme.typography.textStyles.screenTitleWide
        : theme.typography.textStyles[variant],
    [theme, variant, width],
  );
  const textStyle = useMemo(
    () =>
      resolveAppTextStyle({
        variantStyle,
        override: style,
        lineHeightFor: theme.typography.lineHeightFor,
      }),
    [variantStyle, style, theme.typography.lineHeightFor],
  );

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
