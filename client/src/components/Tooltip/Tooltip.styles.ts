import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';

export type TooltipStyles = ReturnType<typeof createStyles>;

export function createStyles(theme: Theme) {
  const bubbleBg = theme.colors.card;
  const bubbleText = theme.colors.text;
  const arrowSize = theme.spacing.xs;

  return StyleSheet.create({
    wrapper: {
      position: 'relative',
      alignItems: 'center',
    },
    bubble: {
      position: 'absolute',
      bottom: '100%',
      marginBottom: arrowSize,
      minWidth: 120,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: bubbleBg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.control,
      ...theme.shadow,
      zIndex: 20,
    },
    bubblePlain: {
      position: 'absolute',
      minWidth: 120,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: bubbleBg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.control,
      ...theme.shadow,
      zIndex: 9999,
    },
    arrow: {
      position: 'absolute',
      alignSelf: 'center',
      width: 0,
      height: 0,
      borderLeftWidth: arrowSize,
      borderRightWidth: arrowSize,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
    },
    arrowAbove: {
      bottom: -arrowSize,
      borderTopWidth: arrowSize,
      borderTopColor: bubbleBg,
    },
    arrowBelow: {
      top: -arrowSize,
      borderBottomWidth: arrowSize,
      borderBottomColor: bubbleBg,
    },
    text: {
      color: bubbleText,
      fontSize: theme.typography.size.xs,
      lineHeight: theme.typography.lineHeight[12],
      textAlign: 'center',
      fontFamily: theme.typography.family.medium,
    },
  });
}
