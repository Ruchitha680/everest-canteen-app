import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  shadow,
  fonts,
}: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.tabBorder,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
      gap: spacing.sm,
      ...shadow,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
      paddingVertical: spacing.xs,
      borderRadius: radius.statusPill,
    },
    tabActive: {
      backgroundColor: colors.accentSoft,
    },
    emoji: {
      fontSize: typography.size.md,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.inactiveTab,
    },
    labelActive: {
      fontFamily: fonts.bold,
      color: colors.accent,
    },
  });
