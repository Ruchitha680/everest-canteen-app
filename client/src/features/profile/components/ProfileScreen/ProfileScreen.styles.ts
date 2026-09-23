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
    scrollContent: {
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
      maxWidth: dimensions.menuCardMaxWidth - spacing.l * 2,
    },
    headerInnerWrap: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.l,
    },
    headerInner: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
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
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.l,
      alignItems: 'center',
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
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: spacing.md,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    rowLabel: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
      marginBottom: spacing.sm,
    },
    rowValue: {
      fontFamily: fonts.medium,
      fontSize: typography.size.md,
      color: colors.text,
    },
    notificationRow: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      flexWrap: 'nowrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.md,
    },
    notificationIcon: {
      marginRight: spacing.md,
      alignSelf: 'center',
    },
    notificationLabel: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    notificationLabelGroup: {
      flex: 1,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    switchControl: {
      // Android's native Switch has a fixed footprint; scale shrinks it.
      transform: [{ scale: 0.8 }],
    },
    notificationHintWrap: {
      alignSelf: 'stretch',
      paddingBottom: spacing.md,
    },
    notificationHintText: {
      fontSize: typography.size.sm,
      color: colors.muted,
      lineHeight: 18,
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
