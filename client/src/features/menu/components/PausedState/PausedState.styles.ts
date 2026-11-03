import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export const createStyles = (
  { colors, spacing, typography }: Theme,
  responsive: Responsive,
) => {
  const titleSize = responsive.isPhone
    ? typography.size.lg
    : responsive.isTablet
      ? typography.size.xl
      : typography.size[28];
  const bodySize = responsive.isPhone
    ? typography.size.sm
    : responsive.isTablet
      ? typography.size.md
      : typography.size[18];
  const iconCircleSize = responsive.isPhone
    ? 52
    : responsive.isTablet
      ? 64
      : 76;

  return StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      gap: responsive.isPhone ? spacing.sm : spacing.md,
    },
    iconCircle: {
      width: iconCircleSize,
      height: iconCircleSize,
      borderRadius: iconCircleSize / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.lightDelete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
      marginBottom: responsive.isPhone ? spacing.xs : spacing.sm,
    },
    title: {
      fontFamily: typography.family.extrabold,
      fontSize: titleSize,
      lineHeight: typography.lineHeightFor(titleSize),
      color: colors.heading,
      textAlign: 'center',
    },
    body: {
      maxWidth: responsive.isPhone ? 280 : responsive.isTablet ? 360 : 440,
      fontFamily: typography.family.regular,
      fontSize: bodySize,
      lineHeight: typography.lineHeightFor(bodySize),
      color: colors.textSecondary,
      textAlign: 'center',
    },
  });
};
