import { Platform, StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography, dimensions }: Theme,
  viewportWidth: number,
) => {
  const isDialog =
    Platform.OS === 'web' || viewportWidth > dimensions.mobileMaxWidth;
  const panelWidth = isDialog
    ? Math.min(
        dimensions.modalDialogMaxWidth,
        Math.max(0, viewportWidth - spacing.xl * 2),
      )
    : Math.min(viewportWidth, dimensions.modalSheetMaxWidth);
  const contentWidth = Math.max(0, panelWidth - spacing.xl * 2);

  const GAP = spacing.sm;
  const MIN_TILE = spacing.xxl + spacing.lg;
  const iconsPerRow = Math.min(
    dimensions.categoryIconMaxPerRow,
    Math.max(
      dimensions.categoryIconMinPerRow,
      Math.floor((contentWidth + GAP) / (MIN_TILE + GAP)),
    ),
  );
  const tileDimension = Math.max(
    0,
    Math.floor((contentWidth - (iconsPerRow - 1) * GAP) / iconsPerRow),
  );

  return StyleSheet.create({
    sheet: {
      gap: spacing.md,
      paddingBottom: spacing.md,
      flexShrink: 1,
    },
    scroll: {
      flexShrink: 1,
    },
    sheetContent: {
      gap: spacing.xs,
    },
    field: {
      marginBottom: 0,
    },
    fieldBlock: {
      gap: spacing.xs,
    },
    title: {
      ...typography.textStyles.modalHeading,
      marginBottom: 0,
    },
    label: {
      ...typography.textStyles.fieldLabel,
    },
    inputLabel: {
      ...typography.textStyles.fieldLabel,
      marginBottom: spacing.xs,
    },
    iconGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    iconTile: {
      width: tileDimension,
      height: tileDimension,
      borderRadius: radius.field,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconTileSelected: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    iconGlyph: {
      fontSize: typography.size[16],
    },
    iconGlyphSelected: {
      fontSize: typography.size.lg,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    button: {
      flex: 1,
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    buttonLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });
};
