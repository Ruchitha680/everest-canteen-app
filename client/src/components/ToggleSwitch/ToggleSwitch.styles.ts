import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const TOGGLE_SWITCH_KNOB_SLIDE = 22;

export const createStyles = ({ colors }: Theme) => {
  const trackWidth = 52;
  const trackHeight = 30;
  const knobSize = 26;
  const trackPadding = 2;

  return StyleSheet.create({
    track: {
      width: trackWidth,
      height: trackHeight,
      borderRadius: trackHeight / 2,
      justifyContent: 'center',
      padding: trackPadding,
    },
    trackOn: {
      backgroundColor: colors.accent,
    },
    trackOff: {
      backgroundColor: colors.border,
    },
    knob: {
      width: knobSize,
      height: knobSize,
      borderRadius: knobSize / 2,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 2,
      elevation: 2,
    },
    knobOn: {
      backgroundColor: colors.green,
    },
    knobOff: {
      backgroundColor: colors.card,
    },
  });
};
