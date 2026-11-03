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
      backgroundColor: colors.accent,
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
    ordersBadge: {
      position: 'absolute',
      top: -5,
      right: -11,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 3,
      borderRadius: 8,
      backgroundColor: colors.onSplash,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ordersBadgeText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size[11],
      lineHeight: typography.lineHeight[11],
      color: colors.card,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.muted,
    },
    labelActive: {
      fontFamily: typography.family.bold,
      color: colors.onPrimary,
    },
    labelDisabled: {
      color: colors.muted,
    },
  });
