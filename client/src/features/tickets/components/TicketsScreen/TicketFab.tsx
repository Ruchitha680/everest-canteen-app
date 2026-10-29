import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, useWindowDimensions } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './TicketFab.styles';

export function TicketFab({
  isCompact,
  onPress,
}: {
  isCompact: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const styles = useMemo(
    () => createStyles(theme, { compact: isCompact }),
    [theme, isCompact],
  );

  const right = useMemo(() => {
    const { menuCardMaxWidth, avatarSize } = theme.dimensions;
    const gap = theme.spacing.xl;

    const columnRight =
      windowWidth > menuCardMaxWidth
        ? (windowWidth + menuCardMaxWidth) / 2
        : windowWidth;

    const cardsRight = columnRight - gap;
    const fabLeft = cardsRight + gap + theme.spacing.sm + theme.spacing.md;

    const desiredInset = windowWidth - (fabLeft + avatarSize);

    return Math.max(gap, desiredInset);
  }, [theme, windowWidth]);

  return (
    <Pressable
      testID="fab-report-ticket"
      accessibilityRole="button"
      accessibilityLabel={strings.tickets.reportTitle}
      style={[styles.fab, { right }]}
      onPress={onPress}
    >
      <Text style={styles.fabIcon}>+</Text>
    </Pressable>
  );
}
