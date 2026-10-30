import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
    },
    text: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.muted,
      textAlign: 'center',
    },
  });
