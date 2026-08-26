import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsScreenStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing, typography, fonts, dimensions, radius, shadow }: Theme,
  { compact }: TicketsScreenStyleParams,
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
      paddingTop: spacing.xxl + 3,
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl + 8,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
    },
    searchBar: {
      marginTop: spacing.xl,
    },
    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md - 4,
      marginTop: spacing.xxl + 8,
    },
    sectionEmoji: {
      fontSize: 28,
    },
    sectionTitle: {
      fontFamily: fonts.slab,
      fontSize: compact ? typography.size.xl : 36,
      lineHeight: compact ? 34 : 40,
      color: colors.heading,
    },
    cardList: {
      gap: spacing.xl - 4,
      marginTop: spacing.xl + 1,
    },
    actionError: {
      marginTop: spacing.lg,
      fontFamily: fonts.nunitoMedium,
      fontSize: typography.size.sm,
      color: colors.error,
    },
    fab: {
      position: 'absolute',
      right: spacing.xl,
      bottom: compact ? 96 : spacing.xl + 8,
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
      fontSize: 24,
      lineHeight: 28,
      color: colors.textOnAccent,
      fontWeight: '600',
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
      fontFamily: fonts.nunitoSemibold,
      fontSize: typography.size.sm,
      color: colors.green,
    },
  });
