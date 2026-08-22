import { StyleSheet } from 'react-native';
import type { Palette } from '../../theme/colors';
import { radius } from '../../theme/spacing';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export const createStyles = (palette: Palette) =>
  StyleSheet.create({
    button: {
      backgroundColor: palette.primary,
      borderRadius: radius.m,
      paddingVertical: spacing.m,
      paddingHorizontal: spacing.m,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.s,
    },
    buttonDisabled: {
      backgroundColor: palette.disabledSurface,
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: palette.onPrimary,
    },
    labelDisabled: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: palette.textSecondary,
    },
  });
