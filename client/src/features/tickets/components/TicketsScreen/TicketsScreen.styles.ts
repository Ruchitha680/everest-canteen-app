import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsScreenStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing, typography, fonts, dimensions }: Theme,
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
      paddingHorizontal: dimensions.pagePaddingX,
      paddingTop: spacing.xxl + 3,
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl + 8,
      alignSelf: 'flex-start',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth + dimensions.pagePaddingX * 2,
    },
    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md - 4,
      marginTop: spacing.xxl + 24,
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
    fab: {
      position: 'absolute',
      right: spacing.xl,
      bottom: compact ? 96 : spacing.xl + 8,
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 5,
    },
    fabContent: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    fabIcon: {
      fontSize: 24,
      lineHeight: 28,
      color: colors.textOnAccent,
      fontWeight: '600',
    },
    fabLabel: {
      fontFamily: fonts.nunitoSemibold,
      fontSize: typography.size.xs,
      lineHeight: 15,
      color: colors.textOnAccent,
      textAlign: 'center',
    },
  });
