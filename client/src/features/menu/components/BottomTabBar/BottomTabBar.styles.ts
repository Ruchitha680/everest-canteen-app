import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography, shadow, dimensions }: Theme,
  bottomInset: number = 0,
) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.sm + 2,
      paddingBottom: spacing.sm + 2 + bottomInset,
      paddingHorizontal: spacing.xl,
      gap: spacing.sm,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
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
    tabDisabled: {
      opacity: 0.5,
    },
    emojiWrap: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    emoji: {
      fontSize: typography.size.md,
    },
    ordersDot: {
      position: 'absolute',
      top: -2,
      right: -8,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    ordersDotWarning: {
      backgroundColor: colors.danger,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.muted,
    },
    labelActive: {
      fontFamily: typography.family.bold,
      color: colors.accent,
    },
    labelDisabled: {
      color: colors.muted,
    },
  });
