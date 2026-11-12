import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';

export function createStyles(theme: Theme, topInset: number = 0) {
  const { colors, spacing, typography } = theme;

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
    headerTitle: {
      ...typography.wrap,
      fontFamily: typography.family.display,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    content: {
      flexGrow: 1,
      maxWidth: dimensions.menuCardMaxWidth,
      width: '100%',
      alignSelf: 'center',
      paddingHorizontal: spacing.l,
      paddingTop: spacing.xl,
      paddingBottom: spacing.xxl,
    },
    sectionTitle: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
      marginTop: spacing.xl,
      marginBottom: spacing.sm,
    },
    body: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
      lineHeight: typography.lineHeight[16],
      marginBottom: spacing.md,
    },
    bulletRow: {
      flexDirection: 'row',
      marginBottom: spacing.xs,
      paddingLeft: spacing.s,
    },
    bullet: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
      marginRight: spacing.s,
      lineHeight: typography.lineHeight[16],
    },
    bulletText: {
      flex: 1,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
      lineHeight: typography.lineHeight[16],
    },
    subLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.text,
      lineHeight: typography.lineHeight[16],
    },
  });
}
