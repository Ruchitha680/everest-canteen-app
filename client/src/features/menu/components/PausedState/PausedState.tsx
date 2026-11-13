import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './PausedState.styles';

interface PausedStateProps {
  testID?: string;
}

export function PausedState({
  testID = 'service-paused-state',
}: PausedStateProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const iconSize = responsive.isPhone
    ? theme.typography.iconSize.sm
    : responsive.isTablet
      ? theme.typography.iconSize.md
      : theme.typography.iconSize.lg;
  const styles = useMemo(
    () => createStyles(theme, responsive),
    [theme, responsive.width],
  );

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.iconCircle}>
        <Feather name="pause" size={iconSize} color={theme.colors.delete} />
      </View>
      <Text variant="serifHeading" style={styles.title}>
        {strings.menu.pausedStateTitle}
      </Text>
      <Text variant="description" style={styles.body}>
        {strings.menu.pausedStateBody}
      </Text>
    </View>
  );
}
