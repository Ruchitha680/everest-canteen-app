import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export interface OfflineScreenLayout {
  scale: (base: number) => number;
  isCompact: boolean;
}

export const createStyles = (
  { colors, spacing, typography }: Theme,
  { scale, isCompact }: OfflineScreenLayout,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: isCompact ? scale(28) : scale(48),
    },
    content: {
      width: '100%',
      maxWidth: scale(460),
      alignItems: 'center',
    },
    iconBadge: {
      width: scale(96),
      height: scale(96),
      borderRadius: 999,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: scale(28),
    },
    title: {
      fontFamily: typography.family.display,
      fontSize: typography.size[24],
      lineHeight: typography.lineHeight[24],
      color: colors.heading,
      textAlign: 'center',
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.sm,
      maxWidth: scale(340),
    },
    buttonWrap: {
      marginTop: spacing.xl,
      alignSelf: 'stretch',
      alignItems: 'center',
    },
    retryButton: {
      backgroundColor: colors.accent,
      borderRadius: 16,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.m,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.s,
    },
    retryButtonDisabled: {
      opacity: 0.5,
    },
    retryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textOnAccent,
      textAlign: 'center',
    },
  });
