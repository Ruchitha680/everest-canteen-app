import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './SegmentedToggle.styles';

export interface SegmentedToggleOption {
  key: string;
  label: string;
}

interface SegmentedToggleProps {
  options: SegmentedToggleOption[];
  activeKey: string;
  onChange: (key: string) => void;
  testIDPrefix?: string;
}

export function SegmentedToggle({
  options,
  activeKey,
  onChange,
  testIDPrefix = 'segment',
}: SegmentedToggleProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.track}>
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
            style={[styles.segment, isActive && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
