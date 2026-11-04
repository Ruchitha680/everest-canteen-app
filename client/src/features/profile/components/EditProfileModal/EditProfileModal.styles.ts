import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, spacing, typography } = theme;

  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.l,
    },
    center: {
      flex: 1,
      width: '100%',
      maxWidth: 420,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheet: {
      width: '100%',
      maxHeight: '100%',
      maxWidth: 420,
      backgroundColor: colors.card,
      borderRadius: 16,
    },
    sheetContent: {
      padding: spacing.l,
      gap: spacing.xs,
    },
    scroll: {
      flexShrink: 1,
    },
    title: {
      textAlign: 'center',
    },
    field: {
      marginBottom: 0,
    },
    label: {
      ...typography.textStyles.fieldLabel,
    },
    inputLabel: {
      ...typography.textStyles.fieldLabel,
      marginBottom: spacing.xs,
    },
    fieldGroup: {
      gap: spacing.xs,
    },
    fieldsGroup: {
      gap: spacing.lg,
    },
    infoText: {
      color: colors.error,
      textAlign: 'center',
    },
    errorText: {
      color: colors.error,
      textAlign: 'center',
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    actionButton: {
      flex: 1,
    },
  });
}
