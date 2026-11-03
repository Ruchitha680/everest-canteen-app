import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, useWindowDimensions } from 'react-native';
import { Plus } from 'lucide-react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './TicketFab.styles';

export function TicketFab({
  onPress,
}: {
  onPress: () => void;
}) {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const styles = useMemo(
    () => createStyles(theme, windowWidth),
    [theme, windowWidth],
  );

  const right = useMemo(() => {
    const contentWidth = Math.min(
      windowWidth,
      theme.dimensions.menuCardMaxWidth,
    );
    const contentRightInset = (windowWidth - contentWidth) / 2;

    return contentRightInset + theme.spacing.xl;
  }, [theme, windowWidth]);

  return (
    <Pressable
      testID="fab-report-ticket"
      accessibilityRole="button"
      accessibilityLabel={strings.tickets.reportTitle}
      style={[styles.fab, { right }]}
      onPress={onPress}
    >
      <Plus
        color={theme.palette.inkOnYellow}
        size={windowWidth > 0 && windowWidth < 480 ? 18 : 20}
        strokeWidth={2.2}
      />
      <Text style={styles.fabLabel}>{strings.tickets.reportButton}</Text>
    </Pressable>
  );
}
