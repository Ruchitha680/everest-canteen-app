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
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accentSoft,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: 22,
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
