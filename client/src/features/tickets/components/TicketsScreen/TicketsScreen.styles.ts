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
      paddingHorizontal: spacing.xl,
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.mobileMaxWidth,
      gap: spacing.md,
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
      gap: spacing.md,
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
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
    fabIcon: {
      fontSize: 28,
      lineHeight: 32,
      color: colors.textOnAccent,
      fontWeight: '600',
    },
  });
