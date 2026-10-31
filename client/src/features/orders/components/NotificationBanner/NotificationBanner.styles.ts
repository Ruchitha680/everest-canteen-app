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
      minWidth: 0,
      paddingVertical: spacing.md,
      paddingLeft: spacing.lg,
      paddingRight: spacing.lg,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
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
      minWidth: 0,
      gap: spacing.xs,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    heading: {
      flex: 1,
      minWidth: 0,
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
      minHeight: 40,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.control,
    },
    enableLabel: {
      ...typography.wrap,
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    closeButton: {
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
