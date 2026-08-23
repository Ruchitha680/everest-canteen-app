import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface TicketsHeaderStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, radius, spacing, typography, fonts, dimensions }: Theme,
  { compact }: TicketsHeaderStyleParams,
) =>
  StyleSheet.create({
    header: {
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      minHeight: compact ? undefined : dimensions.ticketHeaderHeight,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: compact ? spacing.xl : dimensions.pagePaddingX,
      paddingTop: compact ? spacing.md : spacing.lg + 4,
      paddingBottom: compact ? spacing.md : spacing.lg + 4,
    },
    greetingBlock: {
      flex: 1,
      gap: 6,
    },
    greeting: {
      fontFamily: fonts.slab,
      fontSize: compact ? typography.size.lg : 32,
      lineHeight: compact ? 30 : 36,
      color: colors.heading,
    },
    subtitle: {
      fontFamily: fonts.nunitoMedium,
      fontSize: compact ? typography.size.sm : 18,
      color: colors.muted,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md + 2,
    },
    navPill: {
      minHeight: 48,
      borderRadius: radius.statusPill,
      paddingHorizontal: 18,
      paddingVertical: spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navPillActive: {
      backgroundColor: colors.accentSoft,
    },
    navLabel: {
      fontFamily: fonts.nunitoSemibold,
      fontSize: 18,
      color: colors.inactiveTab,
    },
    navLabelActive: {
      fontFamily: fonts.nunitoBold,
      color: colors.accent,
    },
    avatar: {
      width: dimensions.ticketAvatarSize,
      height: dimensions.ticketAvatarSize,
      borderRadius: dimensions.ticketAvatarSize / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      fontFamily: fonts.nunitoBold,
      fontSize: 20,
      color: colors.textOnAccent,
    },
  });
