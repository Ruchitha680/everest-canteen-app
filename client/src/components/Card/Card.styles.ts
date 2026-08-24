import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';

export type CardPadding = 'default' | 'compact' | 'tight';

const PADDING_SCALE = {
  default: 'l',
  compact: 'm',
  tight: 'md',
} as const;

/**
 * `radius` lets dense feature cards adopt the Menu card's 18pt corner
 * (`radius.field`) instead of the shared 28pt surface corner.
 */
export function createStyles(
  theme: Theme,
  padding: CardPadding = 'default',
  borderRadius?: number,
) {
  const { colors, radius, spacing } = theme;

  return StyleSheet.create({
    card: {
      width: '100%',
      backgroundColor: colors.card,
      borderRadius: borderRadius ?? radius.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing[PADDING_SCALE[padding]],
    },
  });
}
