import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import {
  createStyles,
  createToneStyles,
  type OrdersBannerTone,
} from './OrdersBanner.styles';

interface OrdersBannerProps {
  message: string;
  tone?: OrdersBannerTone;
  messageTestID?: string;
}

const TONE_ICON = {
  info: 'info-outline',
  warning: 'warning',
  error: 'error-outline',
} as const;

export function OrdersBanner({
  message,
  tone = 'info',
  messageTestID,
}: OrdersBannerProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const toneStyles = useMemo(
    () => createToneStyles(theme, tone),
    [theme, tone],
  );

  return (
    <View style={styles.wrapper} accessibilityRole="alert">
      <View style={styles.card}>
        <View style={[styles.strip, toneStyles.strip]} />

        <View style={styles.content}>
          <View style={[styles.iconCircle, toneStyles.iconCircle]}>
            <MaterialIcons
              name={TONE_ICON[tone]}
              size={16}
              color={toneStyles.iconColor}
            />
          </View>

          <Text style={styles.message} testID={messageTestID}>
            {message}
          </Text>
        </View>
      </View>
    </View>
  );
}
