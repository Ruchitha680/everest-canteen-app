import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export type OrdersBannerTone = 'info' | 'warning' | 'error';

export const createStyles = ({
  colors,
  radius,
  shadow,
  spacing,
  typography,
}: Theme) =>
  StyleSheet.create({
    wrapper: {
      width: '100%',
      marginBottom: spacing.lg,
      ...shadow,
    },
    card: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.borderSoft,
      borderRadius: radius.control,
      overflow: 'hidden',
    },
    strip: {
      width: 6,
      alignSelf: 'stretch',
    },
    content: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    iconCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    message: {
      flex: 1,
      minWidth: 0,
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeightFor(typography.size.sm),
      color: colors.heading,
    },
  });

export function createToneStyles({ colors }: Theme, tone: OrdersBannerTone) {
  switch (tone) {
    case 'error':
      return {
        strip: { backgroundColor: colors.delete },
        iconCircle: { borderColor: colors.delete },
        iconColor: colors.delete,
      };
    case 'warning':
      return {
        strip: { backgroundColor: colors.accent },
        iconCircle: { borderColor: colors.warningText },
        iconColor: colors.warningText,
      };
    case 'info':
    default:
      return {
        strip: { backgroundColor: colors.muted },
        iconCircle: { borderColor: colors.muted },
        iconColor: colors.muted,
      };
  }
}
