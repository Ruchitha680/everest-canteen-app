import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { View } from 'react-native';

import { useResponsive } from '../../../../utils/responsive';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './KitchenNotice.styles';

export function KitchenNotice({
  isCompact,
  testID,
  message,
}: {
  isCompact: boolean;
  testID: string;
  message: string;
}) {
  const theme = useTheme();
  const responsive = useResponsive();

  const styles = useMemo(
    () => createStyles(theme, isCompact, { scale: responsive.scale }),
    [theme, isCompact, responsive.scale],
  );

  return (
    <View style={styles.screen} testID={testID}>
      <Text style={styles.notice}>{message}</Text>
    </View>
  );
}
