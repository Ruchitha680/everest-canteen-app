import { useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './AppSelect.styles';
import type {
  AppSelectOption,
  DropdownPlacement,
} from './AppSelectShared.types';
import type { DropdownHitArea } from './dropdownDismiss';

export interface AppSelectDropdownProps {
  /** Window-space trigger rect; drives web positioning, ignored inline. */
  anchor: DropdownHitArea | null;
  placement: DropdownPlacement;
  options: AppSelectOption[];
  value: string;
  triggerTestID: string;
  onChoose: (id: string) => void;
  onClose: () => void;
  /** Reports the rendered list rect so hosts can hit-test presses. */
  onListLayout: (area: DropdownHitArea) => void;
}

/**
 * Default (native) dropdown surface: the list renders inline inside the
 * select's own stacking context, absolutely anchored to the trigger, so it
 * stays contained within a hosting modal card.
 */
export function AppSelectDropdown({
  placement,
  options,
  value,
  triggerTestID,
  onChoose,
  onClose,
  onListLayout,
}: AppSelectDropdownProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const layoutRef = useRef<View>(null);

  function reportLayout(): void {
    layoutRef.current?.measureInWindow((x, y, width, height) => {
      onListLayout({ x, y, width, height });
    });
  }

  return (
    <>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        testID={`${triggerTestID}-backdrop`}
      />
      <View
        ref={layoutRef}
        onLayout={reportLayout}
        style={[styles.list, placement.dropUp && styles.listUp]}
      >
        <ScrollView
          style={[styles.listScroll, { maxHeight: placement.maxListHeight }]}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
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
                <Text style={styles.optionLabel}>{option.label}</Text>
                {selected ? (
                  <Feather
                    name="check"
                    size={theme.typography.size.sm}
                    color={theme.colors.text}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </>
  );
}
