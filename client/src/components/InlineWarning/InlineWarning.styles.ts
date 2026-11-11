import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';

export function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      backgroundColor: theme.colors.pillCream,
      borderRadius: theme.radius.control,
    },
    message: {
      ...theme.typography.wrap,
      fontFamily: theme.typography.family.medium,
      fontSize: theme.typography.size.xs,
      color: theme.colors.warningText,
    },
  });
}
