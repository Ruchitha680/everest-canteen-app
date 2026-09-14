import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

const MODAL_WIDTH = 420;
const MODAL_RADIUS = 28;
const HEADING_BODY_GAP = 10;
const MOBILE_SIDE_MARGIN = 40;

export const createStyles = (
  { colors, fonts, spacing, shadow, dimensions }: Theme,
  /** Viewport width, used to switch between desktop and mobile-web layout. */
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
      paddingBottom: spacing.lg,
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
      fontFamily: fonts.extrabold,
      fontSize: 15,
      lineHeight: 20,
      color: colors.textOnSurface,
      textAlign: 'left',
    },
    body: {
      fontFamily: fonts.regular,
      fontSize: 13,
      lineHeight: 18,
      color: colors.text,
      textAlign: 'left',
      marginTop: isWide ? HEADING_BODY_GAP : spacing.sm,
      flexShrink: 1,
      minWidth: 0,
    },
  });
};
