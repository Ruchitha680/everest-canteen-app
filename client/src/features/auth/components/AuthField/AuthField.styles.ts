import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography, dimensions }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    container: {
      width: '100%',
      marginBottom: spacing.lg,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.heading,
      marginBottom: spacing.sm,
    },
    inputWrap: {
      position: 'relative',
    },
    input: {
      height: s(dimensions.authInputHeight),
      borderRadius: radius.formControl,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      paddingHorizontal: spacing.lg,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.text,
      outlineWidth: 0,
      outlineColor: 'transparent',
    },
    inputSecure: {
      paddingRight: spacing.xxl + spacing.lg,
    },
    inputError: {
      borderColor: colors.error,
    },
    toggle: {
      position: 'absolute',
      right: spacing.md,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    icon: {
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: typography.size.lg,
    },
    errorText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.error,
      marginTop: spacing.xs,
    },
  });
};
