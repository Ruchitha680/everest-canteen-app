import { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

import { dimensions } from '../../theme/dimensions';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './AppSelect.styles';
import { AppSelectDropdown } from './AppSelectDropdown';
import type { DropdownPlacement } from './AppSelectShared.types';
import {
  registerOpenDropdown,
  type DropdownHitArea,
  type OpenDropdownHandle,
} from './dropdownDismiss';

export interface AppSelectOption {
  id: string;
  label: string;
}

interface AppSelectProps {
  value: string;
  options: AppSelectOption[];
  placeholder?: string;
  /**
   * Base testID for the trigger; options derive
   * `${triggerTestID}-option-${id}` and the backdrop `${triggerTestID}-backdrop`.
   */
  triggerTestID: string;
  accessibilityLabel?: string;
  /**
   * Optional ref to the container (e.g. a modal panel) the open list must
   * stay inside: the list flips toward the roomier side and clamps its
   * height so it never spills past that container's edges.
   */
  boundsRef?: React.RefObject<View | null>;
  onSelect: (id: string) => void;
}

/** The open list always keeps at least this many points visible. */
const MIN_LIST_HEIGHT = 160;
/**
 * Reference behavior: the list opens BELOW the field whenever that side can
 * show about three rows; flipping up is a last resort for tight cards.
 */
const MIN_USEFUL_SPACE_BELOW = 132;
/** Hard cap for the internal scroll area when no bounds are provided. */
const MAX_LIST_HEIGHT = dimensions.dropdownListMaxHeight;
/**
 * RN-web delivers one physical trigger press as multiple events (pointer
 * down, pointer up, click). Each runs the host panel's capture layer: some
 * dismiss, the tail one re-opens — the flicker loop. For a short window
 * after opening, close() is latched off so duplicate deliveries cannot
 * undo the open; only genuine later presses (past the window) close it.
 */
const DUPLICATE_PRESS_WINDOW_MS = 300;

/**
 * Pure placement math shared by the bounded flip logic: prefer opening
 * below the trigger while that side has useful room (clamping the list
 * height so it stays inside the container), otherwise flip toward whichever
 * side fits. A floor keeps the list usable even in very tight containers.
 */
export function resolvePlacement(
  triggerTop: number,
  triggerHeight: number,
  boundsTop: number,
  boundsHeight: number,
  margin: number,
): { dropUp: boolean; maxListHeight: number } {
  const spaceBelow =
    boundsTop + boundsHeight - (triggerTop + triggerHeight) - margin;
  const spaceAbove = triggerTop - boundsTop - margin;
  const dropUp =
    spaceBelow < MIN_USEFUL_SPACE_BELOW && spaceAbove >= MIN_USEFUL_SPACE_BELOW;
  return {
    dropUp,
    maxListHeight: Math.min(
      MAX_LIST_HEIGHT,
      Math.max(MIN_USEFUL_SPACE_BELOW, dropUp ? spaceAbove : spaceBelow),
    ),
  };
}

/**
 * Compact native-style select. The trigger stays inline; the option list is
 * delegated to a platform surface — inline-absolute inside the host's
 * stacking context on native, a DOM portal fixed at the trigger on web — so
 * it stays visually contained within a hosting modal card and immune to
 * RN-web press capture. The list scrolls internally past its max height and
 * flips above the trigger when there is no room beneath it.
 */
export function AppSelect({
  value,
  options,
  placeholder,
  triggerTestID,
  accessibilityLabel,
  boundsRef,
  onSelect,
}: AppSelectProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<DropdownHitArea | null>(null);
  const [placement, setPlacement] = useState<DropdownPlacement>({
    dropUp: false,
    maxListHeight: MAX_LIST_HEIGHT,
  });
  const triggerRef = useRef<View>(null);
  // Latest window-space rects published to the dismissal registry so hosts
  // can tell presses on the open option list from dismissable outside-taps.
  const dropdownRef = useRef<OpenDropdownHandle | null>(null);
  // Until this timestamp, close attempts are latched off so duplicate
  // deliveries of the opening press cannot flip the list shut again.
  const ignoreClosesUntilRef = useRef(0);
  // Last time the trigger actually changed state; further toggle presses
  // inside the duplicate window are dropped (RN-web multi-dispatch).
  const lastToggleAtRef = useRef(0);
  const { height: windowHeight } = useWindowDimensions();

  const selectedLabel =
    options.find((option) => option.id === value)?.label ?? placeholder;

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handle = registerOpenDropdown(close);
    dropdownRef.current = handle;
    // Hardware back is native-only; registering on web just logs an error.
    const backHandler =
      Platform.OS === 'web'
        ? { remove: () => undefined }
        : BackHandler.addEventListener('hardwareBackPress', () => {
            close();
            return true;
          });
    return () => {
      handle.unregister();
      dropdownRef.current = null;
      backHandler.remove();
    };
  }, [open]);

  function openList(): void {
    ignoreClosesUntilRef.current = Date.now() + DUPLICATE_PRESS_WINDOW_MS;
    setOpen(true);
    setAnchor(null);
    setPlacement({ dropUp: false, maxListHeight: MAX_LIST_HEIGHT });
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      dropdownRef.current?.setTriggerArea({ x, y, width, height });
      setAnchor({ x, y, width, height });
      const bounds = boundsRef?.current;
      if (bounds) {
        // Contained mode: stay inside the hosting container.
        bounds.measureInWindow((_bx, by, _bw, bh) => {
          setPlacement(resolvePlacement(y, height, by, bh, theme.spacing.xs));
        });
        return;
      }
      const spaceBelow = windowHeight - (y + height);
      const spaceAbove = y;
      if (
        spaceBelow < MIN_LIST_HEIGHT + theme.spacing.lg &&
        spaceAbove > spaceBelow
      ) {
        setPlacement((current) => ({ ...current, dropUp: true }));
      }
    });
  }

  function close(): boolean {
    if (Date.now() < ignoreClosesUntilRef.current) {
      return false;
    }
    lastToggleAtRef.current = Date.now();
    setOpen(false);
    return true;
  }

  function choose(id: string): void {
    // Selecting is deliberate user intent — never latched.
    ignoreClosesUntilRef.current = 0;
    setOpen(false);
    onSelect(id);
  }

  function handleListLayout(area: DropdownHitArea): void {
    dropdownRef.current?.setListAreas([area]);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        ref={triggerRef}
        testID={triggerTestID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: open }}
        style={styles.trigger}
        onPress={() => {
          if (
            Date.now() - lastToggleAtRef.current <
            DUPLICATE_PRESS_WINDOW_MS
          ) {
            return;
          }
          if (open) {
            close();
          } else {
            openList();
          }
        }}
      >
        <Text
          style={[
            styles.value,
            selectedLabel === placeholder && styles.placeholder,
          ]}
        >
          {selectedLabel}
        </Text>
        <Feather
          name={open ? 'chevron-up' : 'chevron-down'}
          size={theme.typography.size.md}
          color={theme.colors.textSecondary}
        />
      </Pressable>
      {open ? (
        <AppSelectDropdown
          anchor={anchor}
          placement={placement}
          options={options}
          value={value}
          triggerTestID={triggerTestID}
          onChoose={choose}
          onClose={close}
          onListLayout={handleListLayout}
        />
      ) : null}
    </View>
  );
}
