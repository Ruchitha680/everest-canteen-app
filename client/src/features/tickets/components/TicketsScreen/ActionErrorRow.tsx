import { useMemo } from 'react';
import { Text } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ActionErrorRow.styles';

export function ActionErrorRow({ message }: { message: string }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Text style={styles.actionErrorRow} testID="tickets-action-error">
      {message}
    </Text>
  );
}
