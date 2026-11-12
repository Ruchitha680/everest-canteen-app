import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './OrderInfoNotice.styles';

interface OrderInfoNoticeProps {
  message: string;
  testID: string;
  isCompact?: boolean;
  compactSpacing?: boolean;
}

export function OrderInfoNotice({
  message,
  testID,
  isCompact = false,
  compactSpacing = false,
}: OrderInfoNoticeProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () =>
      createStyles(
        theme,
        isCompact,
        { scale: responsive.scale },
        compactSpacing,
      ),
    [theme, isCompact, compactSpacing, responsive.width],
  );

  return (
    <View style={styles.notice} testID={testID}>
      <MaterialIcons
        name="info-outline"
        size={14}
        color={theme.colors.warningText}
        style={styles.icon}
        testID={`${testID}-icon`}
      />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}
