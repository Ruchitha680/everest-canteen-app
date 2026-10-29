import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  fonts,
  radius,
  spacing,
  shadow,
  typography,
}: Theme) =>
  StyleSheet.create({
    shadowWrap: {
      ...shadow,
      marginTop: spacing.md,
      marginBottom: spacing.lg,
    },
    card: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: radius.control,
      overflow: 'hidden',
    },
    strip: {
      width: 8,
      backgroundColor: colors.accent,
      alignSelf: 'stretch',
    },
    content: {
      flex: 1,
      paddingVertical: spacing.md,
      paddingLeft: spacing.lg,
      paddingRight: spacing.xl + spacing.sm,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.xl,
    },
    iconCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: colors.muted,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    iconLetter: {
      fontFamily: fonts.semibold,
      fontSize: typography.size[16],
      lineHeight: typography.lineHeight[16],
      color: colors.muted,
    },
    textColumn: {
      flex: 1,
      gap: spacing.xs,
    },
    heading: {
      fontFamily: fonts.extrabold,
      fontSize: typography.size[16],
      lineHeight: typography.lineHeight[16],
      color: colors.heading,
    },
    body: {
      fontFamily: fonts.regular,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
      color: colors.textSecondary,
      minWidth: 0,
    },
    enableButton: {
      alignSelf: 'flex-start',
      marginTop: spacing.sm,
      minWidth: 96,
      minHeight: 38,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.control,
    },
    enableLabel: {
      fontFamily: fonts.semibold,
      fontSize: typography.size[14],
      color: colors.muted,
    },
    closeButton: {
      position: 'absolute',
      top: spacing.lg,
      right: spacing.lg,
      padding: spacing.xs,
    },
  });
