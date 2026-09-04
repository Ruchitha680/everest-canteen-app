import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';

export function createStyles(theme: Theme, topInset: number = 0) {
  const { colors, fonts, spacing, typography } = theme;

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    container: {
      flexGrow: 1,
    },
    headerBar: {
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingTop: spacing.m + topInset,
      paddingBottom: spacing.m,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
    },
    headerInner: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      alignSelf: 'center',
      paddingHorizontal: spacing.l,
    },
    headerGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s,
    },
    backCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    screenTitle: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
    },
    content: {
      flexGrow: 1,
      alignItems: 'center',
      maxWidth: dimensions.menuCardMaxWidth,
      width: '100%',
      alignSelf: 'center',
      paddingHorizontal: spacing.l,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xxl,
      gap: spacing.md + 2,
    },
    identity: {
      alignItems: 'center',
      paddingVertical: spacing.md,
    },
    circle: {
      width: dimensions.profileCircleSize,
      height: dimensions.profileCircleSize,
      borderRadius: dimensions.profileCircleSize / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    circleInitial: {
      fontFamily: fonts.extrabold,
      fontSize: typography.size.xxl,
      color: colors.textOnAccent,
    },
    roleBadge: {
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.m,
      paddingVertical: spacing.xs,
    },
    roleBadgeText: {
      color: colors.textOnSurface,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s,
      marginTop: spacing.sm,
    },
    identityName: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
      flexShrink: 1,
    },
    row: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: spacing.md,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    rowLabel: {
      flexShrink: 1,
    },
    rowValue: {
      flex: 1,
      textAlign: 'right',
      fontFamily: fonts.medium,
      fontSize: typography.size.md,
      color: colors.text,
    },
    notificationRow: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.md,
    },
    notificationLabelGroup: {
      flexShrink: 1,
      marginRight: spacing.m,
    },
    notificationHint: {
      marginTop: spacing.xs,
      color: colors.muted,
    },
    legalSectionTitle: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.muted,
      alignSelf: 'flex-start',
      marginBottom: spacing.xs,
    },
    legalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.md,
    },
    legalIconContainer: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    legalText: {
      flex: 1,
      fontFamily: fonts.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    actions: {
      alignSelf: 'stretch',
      gap: spacing.md,
    },
    deleteAction: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: spacing.s,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.deleteBorder,
      borderRadius: spacing.lg,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.m,
    },
    deleteActionLabel: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
    loadingArea: {
      minHeight: 220,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorDetail: {
      textAlign: 'center',
      color: colors.textSecondary,
      marginBottom: spacing.md,
    },
    errorTitle: {
      textAlign: 'center',
      marginBottom: spacing.lg,
      color: colors.error,
    },
  });
}
