import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { View } from 'react-native';

import { useResponsive } from '../../../../utils/responsive';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './EmptyOrdersCard.styles';

export function EmptyOrdersCard({
  message,
  testID,
}: {
  message: string;
  testID?: string;
}) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, false, { scale: responsive.scale }),
    [theme, responsive.scale],
  );

  return (
    <View style={styles.card} testID={testID}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}
