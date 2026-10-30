import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.muted,
    },
    textColumn: {
      flex: 1,
      gap: spacing.xs,
    },
    heading: {
      color: colors.heading,
    },
    body: {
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    closeButton: {
      position: 'absolute',
      top: spacing.lg,
      right: spacing.lg,
      padding: spacing.xs,
    },
  });
