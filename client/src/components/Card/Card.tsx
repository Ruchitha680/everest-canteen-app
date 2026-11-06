import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './Card.styles';
import type { CardPadding, CardVariant } from './Card.styles';

interface CardProps {
  children: ReactNode;
  testID?: string;
  padding?: CardPadding;
  radius?: number;
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
}

export function Card({
  children,
  testID,
  padding = 'default',
  radius,
  variant = 'default',
  style,
}: CardProps) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, padding, radius, variant),
    [theme, padding, radius, variant],
  );

  return (
    <View style={style ? [styles.card, style] : styles.card} testID={testID}>
      {children}
    </View>
  );
}
