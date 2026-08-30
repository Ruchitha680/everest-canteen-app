import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsScreenStyleParams {
  compact: boolean;
  /** Safe-area bottom inset (gesture/navigation bar) so the FAB clears it. */
  bottomInset?: number;
}

export const createStyles = (
  { colors, spacing, typography, fonts, dimensions, radius, shadow }: Theme,
  { compact, bottomInset = 0 }: TicketsScreenStyleParams,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: spacing.xl,
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl + 8,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      gap: spacing.md,
    },
    filterBarSticky: {
      backgroundColor: colors.surface,
      gap: spacing.md,
      paddingBottom: spacing.xs,
    },
    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: 0,
    },
    sectionEmoji: {
      fontSize: typography.size.md,
    },
    sectionTitle: {
      fontFamily: fonts.extrabold,
      fontSize: compact ? typography.size.md : typography.size.lg,
      lineHeight: compact ? typography.size.md + 6 : typography.size.lg + 6,
      color: colors.heading,
    },
    cardList: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
    },
    actionError: {
      marginTop: spacing.lg,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.error,
    },
    fab: {
      position: 'absolute',
      right: spacing.xl,
      bottom: compact ? 96 + bottomInset : spacing.xl + 8,
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 5,
    },
    fabIcon: {
      fontFamily: fonts.regular,
      fontSize: 24,
      lineHeight: 28,
      color: colors.textOnAccent,
    },
    toast: {
      position: 'absolute',
      bottom: 100,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.field,
      backgroundColor: colors.lightGreen,
    },
    toastText: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.green,
    },
  });
