import { StyleSheet } from 'react-native';
import type { Palette } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export const createStyles = (palette: Palette) =>
  StyleSheet.create({
    button: {
      backgroundColor: palette.primary,
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: spacing.m,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.s,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonDestructiveSoft: {
      backgroundColor: palette.deleteSoft,
      borderWidth: 0,
    },
    buttonDestructiveOutline: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: palette.deleteEdge,
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: palette.onPrimary,
    },
    labelDestructive: {
      color: palette.deleteAccent,
    },
    labelDisabled: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: palette.textSecondary,
    },
  });
