import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, spacing, typography }: Theme,
  sizes: {
    scale: (base: number) => number;
    gutter?: number;
  } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  const gutter = sizes.gutter ?? spacing.xl;
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.checkoutBg,
    },
    body: {
      flex: 1,
      width: '100%',
    },
    content: {
      flex: 1,
      paddingTop: spacing.xl + 4,
      paddingBottom: spacing.xxl,
    },
    contentWithNotificationBanner: {
      paddingTop: 0,
    },
    inner: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: gutter,
    },
    bigCard: {
      backgroundColor: colors.card,
      borderRadius: s(30),
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      overflow: 'hidden',
    },
    emptyCard: {
      flexGrow: 0,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl * 2,
      gap: spacing.md,
    },
    emptyText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.muted,
    },
    emptyCartIcon: {
      opacity: 0.5,
    },
    pausedNotice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      marginTop: spacing.md,
      padding: spacing.md,
      borderRadius: 16,
      backgroundColor: colors.lightDelete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    pausedNoticeIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    pausedNoticeContent: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    pausedNoticeTitle: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
    pausedNoticeBody: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.textSecondary,
    },
  });
};
