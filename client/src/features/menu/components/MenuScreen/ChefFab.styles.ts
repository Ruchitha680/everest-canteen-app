import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface ChefFabStyleParams {
  compact: boolean;
  bottomInset?: number;
}

export const createStyles = (
  { colors, spacing, typography, dimensions, shadow }: Theme,
  { compact, bottomInset = 0 }: ChefFabStyleParams,
) =>
  StyleSheet.create({
    fab: {
      position: 'absolute',
      right: spacing.xl,
      bottom: compact ? bottomInset + 45 : spacing.xxl - 12,
      width: dimensions.avatarSize,
      height: dimensions.avatarSize,
      borderRadius: dimensions.avatarSize / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
    fabIcon: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.lg,
      color: colors.textOnAccent,
      lineHeight: typography.lineHeight[14],
    },
  });
