import { useMemo } from 'react';
import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './SegmentedToggle.styles';

export interface SegmentedToggleOption {
  key: string;
  label: string;
  badge?: number;
}

export interface SegmentedToggleStyleOverrides {
  track?: StyleProp<ViewStyle>;
  segment?: StyleProp<ViewStyle>;
  segmentActive?: StyleProp<ViewStyle>;
  label?: StyleProp<TextStyle>;
  labelActive?: StyleProp<TextStyle>;
}

interface SegmentedToggleProps {
  options: SegmentedToggleOption[];
  activeKey: string;
  onChange: (key: string) => void;
  testIDPrefix?: string;
  styleOverrides?: SegmentedToggleStyleOverrides;
}

export function SegmentedToggle({
  options,
  activeKey,
  onChange,
  testIDPrefix = 'segment',
  styleOverrides,
}: SegmentedToggleProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.track, styleOverrides?.track]}>
      {options.map((option) => {
        const isActive = option.key === activeKey;
        return (
          <Pressable
            key={option.key}
            testID={`${testIDPrefix}-${option.key}`}
            onPress={() => {
              if (!isActive) {
                onChange(option.key);
              }
            }}
            style={[
              styles.segment,
              isActive && styles.segmentActive,
              isActive
                ? styleOverrides?.segmentActive
                : styleOverrides?.segment,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <View style={styles.labelRow}>
              <Text
                style={[
                  styles.label,
                  isActive && styles.labelActive,
                  isActive ? styleOverrides?.labelActive : styleOverrides?.label,
                ]}
              >
                {option.label}
              </Text>

              {option.badge != null && option.badge >= 1 ? (
                <View
                  style={[
                    styles.badge,
                    isActive && styles.badgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      isActive && styles.badgeTextActive,
                    ]}
                  >
                    {option.badge}
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
