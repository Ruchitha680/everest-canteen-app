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
  /** Overrides the default surface corner (e.g. Menu-style 18pt cards). */
  radius?: number;
}

/**
 * Shared themed surface container. Styles derive exclusively from theme
 * tokens so light/dark switching works without extra wiring.
 */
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
