import { AppText as Text } from '../AppText/AppText';
import { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './AppSelect.styles';

export interface DropdownPlacement {
  dropUp: boolean;
  maxListHeight: number;
}

export interface AppSelectDropdownProps {
  anchor: { x: number; y: number; width: number; height: number } | null;
  placement: DropdownPlacement;
  options: { id: string; label: string }[];
  value: string;
  triggerTestID: string;
  onChoose: (id: string) => void;
  onClose: () => void;
  backdropRect?: {
    left: number;
    top: number;
    width: number;
    height: number;
  } | null;
}

export function AppSelectDropdown({
  anchor,
  placement,
  options,
  value,
  triggerTestID,
  onChoose,
  onClose,
  backdropRect,
}: AppSelectDropdownProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const gap = theme.spacing.xs;
  let floatPosition: StyleProp<ViewStyle> = null;
  if (!anchor) {
    // Nothing to anchor to: keep floatPosition null so the caller decides
    // where the dropdown goes.
  } else if (placement.dropUp) {
    floatPosition = {
      top: undefined,
      bottom: gap,
    };
  } else {
    floatPosition = {
      top: anchor.y + anchor.height + gap,
      bottom: undefined,
    };
  }

  return (
    <View style={styles.dropdownLayer}>
      <Pressable
        style={[
          styles.dropdownBackdrop,
          backdropRect
            ? {
                left: backdropRect.left,
                top: backdropRect.top,
                width: backdropRect.width,
                height: backdropRect.height,
                right: undefined,
                bottom: undefined,
              }
            : null,
        ]}
        onPress={onClose}
        testID={`${triggerTestID}-backdrop`}
      />
      {anchor ? (
        <View
          style={[
            styles.list,
            styles.listFloating,
            floatPosition,
            { left: anchor.x, width: anchor.width },
          ]}
        >
          <ScrollView
            style={{ maxHeight: placement.maxListHeight, flexGrow: 0 }}
            contentContainerStyle={styles.listContent}
          >
            {options.map((option) => {
              const selected = option.id === value;
              return (
                <Pressable
                  key={option.id}
                  testID={`${triggerTestID}-option-${option.id}`}
                  accessibilityRole="button"
                  style={styles.option}
                  onPress={() => {
                    onChoose(option.id);
                  }}
                >
                  {selected ? (
                    <Feather
                      name="check"
                      size={theme.typography.size.sm}
                      color={theme.colors.text}
                    />
                  ) : null}
                  <Text style={styles.optionLabel}>{option.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
