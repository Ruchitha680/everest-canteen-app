import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, fonts, spacing, typography }: Theme) =>
  StyleSheet.create({
    actionErrorRow: {
      marginBottom: spacing.md,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.error,
    },
  });
