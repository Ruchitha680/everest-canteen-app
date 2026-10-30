import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

const MODAL_WIDTH = 560;
const MODAL_RADIUS = 28;
const HEADING_BODY_GAP = 10;
const MOBILE_SIDE_MARGIN = 40;

export const createStyles = (
  { colors, spacing, shadow, dimensions, typography }: Theme,
  viewportWidth: number,
) => {
  const isWide = viewportWidth >= dimensions.desktopBreakpoint;

  return StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.4)',
    },
    card: {
      width: Math.min(
        MODAL_WIDTH,
        Math.max(0, viewportWidth - MOBILE_SIDE_MARGIN),
      ),
      borderRadius: MODAL_RADIUS,
      backgroundColor: colors.card,
      ...shadow,
      paddingTop: spacing.xl,
      paddingHorizontal: spacing.xl,
      paddingBottom: spacing.xl,
    },
    closeButton: {
      position: 'absolute',
      top: spacing.md,
      right: spacing.md,
      width: 32,
      height: 32,
      zIndex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heading: {
      ...typography.textStyles.modalHeading,
      color: colors.textOnSurface,
      textAlign: 'left',
    },
    body: {
      fontFamily: typography.family.regular,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
      color: colors.text,
      textAlign: 'left',
      marginTop: isWide ? HEADING_BODY_GAP : spacing.sm,
      minWidth: 0,
    },
  });
};
