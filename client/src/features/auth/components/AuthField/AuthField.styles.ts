import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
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
      flexDirection: 'row',
      alignItems: 'center',
      height: s(64),
      borderRadius: radius.field,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      paddingHorizontal: spacing.lg,
    },
    inputWrapError: {
      borderColor: colors.error,
    },
    input: {
      flex: 1,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.text,
      outlineWidth: 0,
      outlineColor: 'transparent',
    },
    toggle: {
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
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
