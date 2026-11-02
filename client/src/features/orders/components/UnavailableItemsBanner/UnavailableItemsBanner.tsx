import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './UnavailableItemsBanner.styles';

interface UnavailableItemsBannerProps {
  names: string[];
  onDismiss: () => void;
  testID?: string;
}

export function formatUnavailableNames(names: string[]): string {
  if (names.length <= 1) {
    return names[0] ?? '';
  }

  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }

  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function UnavailableItemsBanner({
  names,
  onDismiss,
  testID,
}: UnavailableItemsBannerProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.scale],
  );

  const description =
    names.length === 1
      ? strings.checkout.unavailableBodyOne.replace('{name}', names[0] ?? '')
      : strings.checkout.unavailableBodyMany.replace(
          '{names}',
          formatUnavailableNames(names),
        );

  return (
    <View style={styles.container} testID={testID} accessibilityRole="alert">
      <MaterialIcons
        name="info-outline"
        size={20}
        color={theme.colors.accent}
        style={styles.icon}
        testID={testID ? `${testID}-icon` : undefined}
      />

      <View style={styles.textColumn}>
        <Text style={styles.heading}>{strings.checkout.unavailableTitle}</Text>
        <Text
          style={styles.body}
          testID={testID ? `${testID}-body` : undefined}
        >
          {description}
        </Text>
      </View>

      <Pressable
        testID={testID ? `${testID}-close` : undefined}
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel={strings.checkout.unavailableDismissLabel}
        hitSlop={10}
        style={styles.closeButton}
      >
        <MaterialIcons name="close" size={18} color={theme.colors.muted} />
      </Pressable>
    </View>
  );
}
