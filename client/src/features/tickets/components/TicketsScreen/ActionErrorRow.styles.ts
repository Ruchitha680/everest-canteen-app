import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    actionErrorRow: {
      marginBottom: spacing.md,
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.error,
    },
  });
