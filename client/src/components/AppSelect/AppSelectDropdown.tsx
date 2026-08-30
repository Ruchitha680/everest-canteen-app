import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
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
  /** Window-space trigger rect that positions the floating option list. */
  anchor: { x: number; y: number; width: number; height: number } | null;
  placement: DropdownPlacement;
  options: { id: string; label: string }[];
  value: string;
  triggerTestID: string;
  onChoose: (id: string) => void;
  onClose: () => void;
}

/**
 * The dropdown renders in its own transparent Modal layer above everything —
 * including the hosting form modal — so no ancestor scroll view, overflow
 * rule, or press-capture layer can clip it or dismiss it mid-interaction.
 * A full-screen invisible backdrop closes it; the option list floats at the
 * trigger's window position, flipped/clamped by the host so it stays
 * visually inside the modal card and scrolls internally when tall.
 */
export function AppSelectDropdown({
  anchor,
  placement,
  options,
  value,
  triggerTestID,
  onChoose,
  onClose,
}: AppSelectDropdownProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const { height: windowHeight } = useWindowDimensions();

  const gap = theme.spacing.xs;
  let floatPosition: StyleProp<ViewStyle> = null;
  if (!anchor) {
    // Until the trigger has been measured only the (invisible) backdrop
    // mounts — the list can never flash at an unpositioned spot.
  } else if (placement.dropUp) {
    floatPosition = {
      top: undefined,
      bottom: windowHeight - anchor.y + gap,
    };
  } else {
    floatPosition = {
      top: anchor.y + anchor.height + gap,
      bottom: undefined,
    };
  }

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.dropdownBackdrop}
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
    </Modal>
  );
}
