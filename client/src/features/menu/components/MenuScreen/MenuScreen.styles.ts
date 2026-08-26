import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface MenuScreenStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing, typography, fonts, dimensions, shadow }: Theme,
  { compact }: MenuScreenStyleParams,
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
      gap: spacing.lg,
      paddingBottom: spacing.xs,
    },
    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    sectionEmoji: {
      fontSize: typography.size.lg,
    },
    sectionTitle: {
      fontFamily: fonts.extrabold,
      fontSize: compact ? typography.size.lg : typography.size.xl,
      color: colors.heading,
    },
    cardList: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
    },
    fab: {
      position: 'absolute',
      right: spacing.xl,
      bottom: compact ? 96 : spacing.xxl,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
    fabIcon: {
      fontFamily: fonts.regular,
      fontSize: typography.size.xxl,
      color: colors.textPrimary,
      lineHeight: 30,
    },
    tabBarSpacer: {
      height: 76,
    },
    tabBar: {
      marginTop: 'auto',
    },
  });
