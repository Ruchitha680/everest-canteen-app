import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsScreenStyleParams {
  compact: boolean;
}

// The tab bar footer already absorbs the safe-area inset, so a fixed offset
// keeps the gap between the floating button and the footer identical across
// every device (vs. adding the device-specific inset here).
const FLOAT_BOTTOM_OFFSET = 20;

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
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl + 8,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      gap: spacing.md,
    },
    filterBarSticky: {
      backgroundColor: colors.surface,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
    },
    filterItem: {
      marginBottom: compact ? spacing.lg + 8 : spacing.md,
    },
    cardList: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
    },
    actionError: {
      marginTop: spacing.lg,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.error,
    },
    fab: {
      position: 'absolute',
      right: spacing.xl,
      bottom: FLOAT_BOTTOM_OFFSET,
      width: dimensions.avatarSize,
      height: dimensions.avatarSize,
      borderRadius: dimensions.avatarSize / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 5,
      marginRight: compact ? 0 : '14%',
    },
    fabIcon: {
      fontFamily: fonts.regular,
      fontSize: typography.size.lg,
      lineHeight: 20,
      color: colors.textOnAccent,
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
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.green,
    },
  });
