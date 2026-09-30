import { Platform, StyleSheet, type ViewStyle } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, spacing, typography, fonts }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    area: {
      backgroundColor: colors.card,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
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
