import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';

export type CardPadding = 'default' | 'compact' | 'tight' | 'none';
export type CardVariant = 'default' | 'profile';

const PADDING_SCALE = {
  default: 'l',
  compact: 'm',
  tight: 'md',
} as const;

export function createStyles(
  theme: Theme,
  padding: CardPadding = 'default',
  borderRadius?: number,
  variant: CardVariant = 'default',
) {
  const { colors, dimensions, profile, radius, spacing } = theme;
  const isProfile = variant === 'profile';

  return StyleSheet.create({
    card: {
      width: '100%',
      backgroundColor: isProfile ? colors.profileCardBg : colors.card,
      borderRadius: isProfile
        ? profile.cardRadius
        : (borderRadius ?? radius.card),
      borderWidth: isProfile ? 0 : dimensions.hairline,
      borderColor: colors.border,
      padding: padding === 'none' ? 0 : spacing[PADDING_SCALE[padding]],
      ...(isProfile
        ? { ...theme.profileCardShadow, overflow: 'hidden' as const }
        : null),
    },
  });
}
