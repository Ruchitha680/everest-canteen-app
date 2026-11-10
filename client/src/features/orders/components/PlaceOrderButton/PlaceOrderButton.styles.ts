import { Platform, StyleSheet, type ViewStyle } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, spacing, typography }: Theme,
  sizes: {
    scale: (base: number) => number;
    gutter?: number;
  } = {
    scale: (base: number) => Math.round(base),
  },
  bottomInset: number = 0,
  isWideWeb: boolean = false,
) => {
  const s = sizes.scale;
  const gutter = sizes.gutter ?? spacing.xl;
  return StyleSheet.create({
    area: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: gutter,
      ...(!isWideWeb && {
        paddingTop: spacing.md,
        paddingBottom: spacing.lg + spacing.sm + bottomInset,
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderTopColor: colors.cardBorderWarm,
      }),
    },
    bar: {
      width: '100%',
      ...(isWideWeb && {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
        paddingBottom: spacing.lg + spacing.xs + bottomInset,
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderTopColor: colors.cardBorderWarm,
      }),
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.lg,
    },
    totalBlock: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    totalLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
      color: colors.textSecondary,
    },
    totalAmount: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      lineHeight: typography.lineHeight[20],
      color: colors.heading,
    },
    button: {
      flex: isWideWeb ? 1 : 1.5,
      ...(isWideWeb && { maxWidth: s(360) }),
      height: s(isWideWeb ? 56 : 64),
      minHeight: s(isWideWeb ? 56 : 64),
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      borderRadius: s(18),
      backgroundColor: colors.orangeDeep,
      ...(Platform.OS === 'web'
        ? ({ transition: 'background-color 150ms ease' } as ViewStyle)
        : null),
    },
    buttonHovered:
      Platform.OS === 'web'
        ? ({ backgroundColor: colors.orangeValue } as ViewStyle)
        : {},
    buttonDisabled: {
      backgroundColor: colors.disabled,
    },
    buttonPaused: {
      backgroundColor: colors.disabledWarm,
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.onPrimary,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
    },
  });
};
