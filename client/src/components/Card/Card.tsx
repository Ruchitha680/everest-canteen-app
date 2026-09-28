import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './Card.styles';
import type { CardPadding } from './Card.styles';

interface CardProps {
  children: ReactNode;
  testID?: string;
  padding?: CardPadding;
  radius?: number;
}

export function Card({
  children,
  testID,
  padding = 'default',
  radius,
}: CardProps) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, padding, radius),
    [theme, padding, radius],
  );

  return (
    <View style={styles.card} testID={testID}>
      {children}
    </View>
  );
}
