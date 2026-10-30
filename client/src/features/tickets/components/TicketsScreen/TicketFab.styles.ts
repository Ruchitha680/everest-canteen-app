import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketFabStyleParams {
  compact: boolean;
}

const FLOAT_BOTTOM_OFFSET = 20;

export const createStyles = (
  { colors, spacing, typography, dimensions, shadow }: Theme,
  _params: TicketFabStyleParams,
) =>
  StyleSheet.create({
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
    },
    fabIcon: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.lg,
      lineHeight: typography.lineHeight[14],
      color: colors.textOnAccent,
    },
  });
