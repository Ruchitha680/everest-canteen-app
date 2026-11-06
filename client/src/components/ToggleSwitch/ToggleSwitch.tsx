import { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { useResponsive } from '../../utils/responsive';
import { createStyles } from './ToggleSwitch.styles';

interface ToggleSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel?: string;
  testID?: string;
}

export function ToggleSwitch({
  value,
  onValueChange,
  accessibilityLabel,
  testID,
}: ToggleSwitchProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const trackWidth = responsive.scale(theme.profile.toggleWidth);
  const trackHeight = responsive.scale(theme.profile.toggleHeight);
  const knobSize = responsive.scale(theme.profile.toggleKnobSize);
  const trackPadding = responsive.scale(theme.profile.togglePadding);
  const knobSlide = trackWidth - knobSize - trackPadding * 2;
  const styles = useMemo(
    () =>
      createStyles(theme, { trackWidth, trackHeight, knobSize, trackPadding }),
    [theme, trackWidth, trackHeight, knobSize, trackPadding],
  );
  const knobProgress = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(knobProgress, {
      toValue: value ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [value, knobProgress]);

  const knobTranslate = knobProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, knobSlide],
  });

  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      hitSlop={responsive.scale(theme.profile.toggleHitSlop)}
      onPress={() => {
        onValueChange(!value);
      }}
      style={[styles.track, value ? styles.trackOn : styles.trackOff]}
    >
      <Animated.View
        style={[
          styles.knob,
          value ? styles.knobOn : styles.knobOff,
          { transform: [{ translateX: knobTranslate }] },
        ]}
      />
    </Pressable>
  );
}
