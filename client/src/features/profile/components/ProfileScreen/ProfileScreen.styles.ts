import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';

export function createStyles(theme: Theme) {
  const { colors, spacing } = theme;

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scrollContent: {
      flexGrow: 1,
    },
    content: {
      flexGrow: 1,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.l,
      alignItems: 'center',
      paddingTop: spacing.lg,
      paddingBottom: spacing.xxl,
      gap: spacing.md + 2,
    },
    actions: {
      alignSelf: 'stretch',
      gap: spacing.md,
    },
    loadingArea: {
      minHeight: 220,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorDetail: {
      textAlign: 'center',
      color: colors.textSecondary,
      marginBottom: spacing.md,
    },
    errorTitle: {
      textAlign: 'center',
      marginBottom: spacing.lg,
      color: colors.error,
    },
  });
}
