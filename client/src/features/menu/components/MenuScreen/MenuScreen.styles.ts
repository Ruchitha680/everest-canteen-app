import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface MenuScreenStyleParams {
  compact: boolean;
  /** Safe-area bottom inset (gesture/navigation bar) so the FAB clears it. */
  bottomInset?: number;
}

export const createStyles = (
  { colors, spacing, typography, fonts, dimensions, radius, shadow }: Theme,
  { compact, bottomInset = 0 }: MenuScreenStyleParams,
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
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      gap: spacing.md,
    },
    // The paused notice fills the viewport so it sits in the middle of
    // the screen instead of hugging the top of the scroll area.
    pausedContent: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    menuColumn: {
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
      flexShrink: 1,
      fontFamily: fonts.extrabold,
      fontSize: compact ? typography.size.md : typography.size.lg,
      color: colors.heading,
    },
    headingDeleteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      marginLeft: 'auto',
      gap: spacing.xs + 2,
      paddingVertical: spacing.sm - 1,
      paddingHorizontal: spacing.md,
      borderRadius: radius.statusPill,
      backgroundColor: colors.lightDelete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    headingDeletePressed: {
      opacity: 0.7,
    },
    headingDeleteIcon: {
      fontSize: typography.size.sm,
    },
    headingDeleteLabel: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
    cardList: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
    },
    fab: {
      position: 'absolute',
      right: spacing.xl,
      bottom: compact ? bottomInset + 45 : spacing.xxl - 12,
      width: 54,
      height: 54,
      borderRadius: 28,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
      marginRight: compact ? 0 : '14%',
    },
    fabIcon: {
      fontFamily: fonts.regular,
      fontSize: typography.size.xxl,
      color: colors.textPrimary,
      lineHeight: 30,
    },
    cartButton: {
      position: 'absolute',
      alignSelf: 'center',
      bottom: compact ? bottomInset + 45 : spacing.xxl - 12,
      borderRadius: radius.button,
      backgroundColor: colors.accent,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
    cartButtonIcon: {
      color: colors.textPrimary,
    },
    cartButtonLabel: {
      fontFamily: fonts.extrabold,
      fontSize: typography.size.sm,
      color: colors.textPrimary,
    },
    tabBarSpacer: {
      height: 76,
    },
    tabBar: {
      marginTop: 'auto',
    },
  });
