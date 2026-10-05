import { Platform, StyleSheet, type ViewStyle } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, spacing, typography, fonts, shadow }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
  bottomInset: number = 0,
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    area: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.borderSoft,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg + bottomInset,
      ...shadow,
    },
    button: {
      alignSelf: 'stretch',
      minHeight: s(48),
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
    label: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      color: colors.textOnAccent,
    },
    amount: {
      fontFamily: typography.family.medium,
      fontSize: 14,
      color: colors.textOnAccent,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
  });
};
