import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export interface ToggleSwitchMetrics {
  trackWidth: number;
  trackHeight: number;
  knobSize: number;
  trackPadding: number;
}

export const createStyles = (theme: Theme, metrics: ToggleSwitchMetrics) => {
  const { trackHeight, knobSize, trackPadding } = metrics;

  return StyleSheet.create({
    track: {
      width: metrics.trackWidth,
      height: trackHeight,
      borderRadius: trackHeight / 2,
      justifyContent: 'center',
      padding: trackPadding,
    },
    trackOn: {
      backgroundColor: theme.colors.profileToggleOnTrack,
    },
    trackOff: {
      backgroundColor: theme.colors.profileToggleOffTrack,
    },
    knob: {
      width: knobSize,
      height: knobSize,
      borderRadius: knobSize / 2,
    },
    knobOn: {
      backgroundColor: theme.colors.profileToggleOnKnob,
    },
    knobOff: {
      backgroundColor: theme.colors.profileToggleOffKnob,
    },
  });
};
