import { useRef, type ReactElement } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { createPortal } from 'react-dom';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './AppSelect.styles';
import type { AppSelectDropdownProps } from './AppSelectDropdown';

/* Fixed-position overrides for the portal surface (RN-web supports
   position:fixed at runtime even though native ViewStyle types do not).
   High z-index keeps it above RN-web Modal containers in document.body. */
const portalBackdrop = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 9000,
} as unknown as ViewStyle;

const portalList = {
  position: 'fixed',
  marginTop: 0,
  marginBottom: 0,
  zIndex: 9001,
} as unknown as ViewStyle;

/**
 * Web dropdown surface: rendered through a DOM portal into document.body so
 * it lives OUTSIDE the hosting modal's responder tree — RN-web press capture
 * inside Modals can no longer dismiss it mid-interaction. Positioned fixed at
 * the measured trigger rect, flipping up and clamping to the placement the
 * host computed against its boundsRef. Falls back to inline absolute
 * anchoring when no anchor rect is known yet (e.g. test renderers without
 * real measurement).
 */
export function AppSelectDropdown({
  anchor,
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
  const { height: windowHeight } = useWindowDimensions();

  function reportLayout(): void {
    layoutRef.current?.measureInWindow((x, y, width, height) => {
      onListLayout({ x, y, width, height });
    });
  }

  function listSurface(positionStyle: ViewStyle): ReactElement {
    return (
      <View
        ref={layoutRef}
        onLayout={reportLayout}
        style={[styles.list, positionStyle]}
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
    );
  }

  if (!anchor) {
    // Inline fallback anchored to the trigger inside its stacking context.
    return (
      <>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          testID={`${triggerTestID}-backdrop`}
        />
        {listSurface(placement.dropUp ? styles.listUp : {})}
      </>
    );
  }

  const gap = theme.spacing.xs;
  const fixedPosition: ViewStyle = {
    ...portalList,
    left: anchor.x,
    width: anchor.width,
    ...(placement.dropUp
      ? { top: undefined, bottom: windowHeight - anchor.y + gap }
      : { top: anchor.y + anchor.height + gap }),
  };

  return createPortal(
    <>
      <Pressable
        style={[styles.backdrop, portalBackdrop]}
        onPress={onClose}
        testID={`${triggerTestID}-backdrop`}
      />
      {listSurface(fixedPosition)}
    </>,
    document.body,
  );
}
