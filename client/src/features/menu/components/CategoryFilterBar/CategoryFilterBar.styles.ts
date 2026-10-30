import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, typography }: Theme) =>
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
      fontFamily: typography.family.medium,
      fontSize: typography.size[18],
      color: colors.accent,
      lineHeight: typography.lineHeight[18],
      textAlign: 'center',
    },
  });
