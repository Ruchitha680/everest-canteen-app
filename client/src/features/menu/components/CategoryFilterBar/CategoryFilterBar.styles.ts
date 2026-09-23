import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, typography, fonts }: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    scroll: {
      flex: 1,
    },
    row: {
      flexDirection: 'row',
      gap: spacing.sm + 2,
      paddingVertical: spacing.xs,
    },
    addButton: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accentSoft,
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: 20,
    },
    addButtonPressed: {
      opacity: 0.75,
    },
    addIcon: {
      fontFamily: fonts.medium,
      fontSize: typography.size.md + 2,
      color: colors.accent,
      lineHeight: typography.size.md + 2,
      textAlign: 'center',
    },
  });
