import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ChefFab.styles';

export function ChefFab({
  compact,
  bottomInset,
  right,
  onPress,
}: {
  compact: boolean;
  bottomInset: number;
  right: number;
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, bottomInset }),
    [theme, compact, bottomInset],
  );

  return (
    <Pressable
      testID="fab-add-item"
      accessibilityRole="button"
      accessibilityLabel={strings.menu.addItem}
      style={[styles.fab, { right }]}
      onPress={onPress}
    >
      <Text style={styles.fabIcon}>+</Text>
    </Pressable>
  );
}
