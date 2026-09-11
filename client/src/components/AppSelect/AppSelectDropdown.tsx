import {
  Pressable,
  ScrollView,
  Text,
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
  /**
   * Trigger rect, in the local coordinates of the nearest positioned
   * ancestor (the select's own wrap View), that positions the floating
   * option list.
   */
  anchor: { x: number; y: number; width: number; height: number } | null;
  placement: DropdownPlacement;
  options: { id: string; label: string }[];
  value: string;
  triggerTestID: string;
  onChoose: (id: string) => void;
  onClose: () => void;
  /**
   * Optional rect (also in wrap-local coordinates) that the invisible
   * press-catcher should cover. When a host constrains the list to a card
   * (boundsRef), this stretches the backdrop across that whole card so ANY
   * touch outside the option list closes it instantly. When unset the
   * backdrop shrinks to the trigger strip.
   */
  backdropRect?: {
    left: number;
    top: number;
    width: number;
    height: number;
  } | null;
}

/**
 * The dropdown renders inline inside the hosting read (not its own Modal
 * layer) so on mobile it stays visually contained within the form card
 * rather than appearing as a disconnected overlay. An absolute full-card
 * backdrop (elevated above the list) closes it; the option list floats at
 * the trigger's local position, flipped/clamped by the host so it stays
 * inside the modal card and scrolls internally when tall.
 */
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
  const styles = createStyles(theme);

  const gap = theme.spacing.xs;
  let floatPosition: StyleProp<ViewStyle> = null;
  if (!anchor) {
    // Until the trigger has been measured only the (invisible) backdrop
    // mounts — the list can never flash at an unpositioned spot.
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
