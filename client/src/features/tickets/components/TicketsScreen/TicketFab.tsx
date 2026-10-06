import { useMemo } from 'react';
import { Pressable, Text } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './TicketFab.styles';

export function TicketFab({
  isCompact,
  right,
  onPress,
}: {
  isCompact: boolean;
  right: number;
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact: isCompact }),
    [theme, isCompact],
  );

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
