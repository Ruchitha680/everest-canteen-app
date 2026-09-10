import { Platform, StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';

const MIN_TILE = 48;
const MAX_ICONS = 6;

export const createStyles = (
  {
    colors,
    radius,
    spacing,
    typography,
    fonts,
  }: Theme,
  viewportWidth: number,
) => {
  const isDialog =
    Platform.OS === 'web' || viewportWidth > dimensions.mobileMaxWidth;
  const panelWidth = isDialog
    ? Math.min(520, Math.max(0, viewportWidth - spacing.xl * 2))
    : Math.min(viewportWidth, 420);
  const contentWidth = Math.max(0, panelWidth - spacing.xl * 2);

  const GAP = spacing.sm;
  const iconsPerRow = Math.min(
    MAX_ICONS,
    Math.max(4, Math.floor((contentWidth + GAP) / (MIN_TILE + GAP))),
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
      gap: spacing.sm,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
      marginBottom: spacing.sm,
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.heading,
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
      fontSize: typography.size.lg - 4,
    },
    iconGlyphSelected: {
      fontSize: typography.size.lg,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
      marginTop: spacing.sm,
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
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });
};
