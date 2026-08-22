import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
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
      height: 64,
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
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    eyeOutline: {
      position: 'absolute',
      width: 22,
      height: 14,
      borderWidth: 2,
      borderRadius: 11,
    },
    pupil: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    slash: {
      position: 'absolute',
      width: 26,
      height: 2,
      borderRadius: 1,
      transform: [{ rotate: '-45deg' }],
    },
    errorText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.error,
      marginTop: spacing.xs,
    },
  });
