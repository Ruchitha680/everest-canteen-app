import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, spacing, typography, radius }: Theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
      marginBottom: spacing.lg,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
      marginBottom: spacing.sm,
    },
    inputShell: {
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.field,
      overflow: 'hidden',
    },
    inputShellError: {
      borderColor: colors.error,
    },
    inputShellFocused: {
      borderColor: colors.inputFocus,
    },
    input: {
      paddingHorizontal: spacing.lg,
      paddingVertical: 10,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
      outlineWidth: 0,
      outlineColor: 'transparent',
    },
    inputWithTrailing: {
      paddingRight: spacing.xxl + spacing.lg,
    },
    multilineInput: {
      minHeight: typography.size.lg * 4,
      textAlignVertical: 'top',
    },
    trailing: {
      position: 'absolute',
      right: spacing.md,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
    },
    error: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.error,
      marginTop: spacing.sm,
    },
    charCountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    charCount: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
      color: colors.muted,
      marginLeft: 'auto',
    },
    tooltipWrapper: {
      alignItems: 'stretch',
      width: '100%',
    },
  });
