import { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { useActiveColorScheme, useTheme } from '../../theme/ThemeProvider';
import { createStyles, TOGGLE_SWITCH_KNOB_SLIDE } from './ToggleSwitch.styles';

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
  const activeScheme = useActiveColorScheme();
  const styles = useMemo(
    () => createStyles(theme, activeScheme === 'dark'),
    [theme, activeScheme],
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
    outputRange: [0, TOGGLE_SWITCH_KNOB_SLIDE],
  });

  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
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
