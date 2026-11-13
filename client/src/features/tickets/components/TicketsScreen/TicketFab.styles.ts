import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

const FLOAT_BOTTOM_OFFSET = 20;

export const createStyles = (
  { colors, palette, spacing, typography, shadow }: Theme,
  viewportWidth: number,
) => {
  const compact = viewportWidth > 0 && viewportWidth < 480;
  const medium = viewportWidth >= 480 && viewportWidth < 900;
  const targetWidth = compact ? 152 : medium ? 166 : 180;
  const width =
    viewportWidth > 0
      ? Math.min(targetWidth, Math.max(144, viewportWidth - spacing.xl * 2))
      : targetWidth;
  const height = compact ? 48 : medium ? 52 : 58;

  return StyleSheet.create({
    fab: {
      position: 'absolute',
      bottom: FLOAT_BOTTOM_OFFSET,
      width,
      minHeight: height,
      borderRadius: height / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      paddingHorizontal: compact
        ? spacing.sm
        : medium
          ? spacing.md
          : spacing.lg,
      gap: compact ? spacing.xs : spacing.sm,
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 5,
    },
    fabLabel: {
      fontFamily: typography.family.semibold,
      fontSize: compact || medium ? typography.size.sm : typography.size.md,
      lineHeight:
        compact || medium
          ? typography.lineHeight[14]
          : typography.lineHeight[16],
      color: palette.inkOnYellow,
      flexShrink: 1,
    },
  });
};
