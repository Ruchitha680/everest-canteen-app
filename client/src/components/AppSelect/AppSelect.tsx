import { useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { dimensions } from '../../theme/dimensions';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './AppSelect.styles';
import { AppSelectDropdown, type DropdownPlacement } from './AppSelectDropdown';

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
 * down, pointer up, click). Without a guard the tail delivery re-opens the
 * list right after a dismissal — the flicker loop. For a short window after
 * any state change, further toggle presses are dropped; only genuine later
 * presses (past the window) toggle again.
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
): DropdownPlacement {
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
 * Compact native-style select. The option list renders inline inside the
 * hosting read (see AppSelectDropdown), so it stays visually contained
 * within the form card on mobile rather than floating in a detached overlay
 * layer. It stays steady until an option or outside tap resolves it, scrolls
 * internally past its max height, and flips above the trigger when there is
 * no room beneath it. An optional boundsRef keeps it inside a given card.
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
  const [anchor, setAnchor] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [placement, setPlacement] = useState<DropdownPlacement>({
    dropUp: false,
    maxListHeight: MAX_LIST_HEIGHT,
  });
  const triggerRef = useRef<View>(null);
  // Anchors the floating list relative to the wrap (nearest positioned
  // ancestor) so it renders inline inside the hosting read, not in a
  // detached Modal layer.
  const wrapRef = useRef<View>(null);
  // Until this timestamp passes since the last state change, extra toggle
  // deliveries of the same press are ignored (RN-web multi-dispatch).
  const lastToggleAtRef = useRef(0);
  // Until this timestamp passes after opening, close attempts are latched
  // off so trailing dispatches of the opening press (which now land on the
  // dropdown's own backdrop) cannot undo the open. Only genuine later
  // presses get through — the list stays steady until then.
  const ignoreClosesUntilRef = useRef(0);
  const { height: windowHeight } = useWindowDimensions();

  const selectedLabel =
    options.find((option) => option.id === value)?.label ?? placeholder;

  function openList(): void {
    lastToggleAtRef.current = Date.now();
    ignoreClosesUntilRef.current = Date.now() + DUPLICATE_PRESS_WINDOW_MS;
    setOpen(true);
    setAnchor(null);
    setPlacement({ dropUp: false, maxListHeight: MAX_LIST_HEIGHT });
    triggerRef.current?.measureInWindow((tx, ty, width, height) => {
      const bounds = boundsRef?.current;
      if (bounds) {
        // Contained mode: stay visually inside the hosting card.
        bounds.measureInWindow((_bx, by, _bw, bh) => {
          setPlacement(resolvePlacement(ty, height, by, bh, theme.spacing.xs));
        });
      }
      // Position the list in the local frame of the wrap View so it renders
      // inline, anchored under the trigger rather than floating in a
      // separate overlay layer.
      wrapRef.current?.measureInWindow((wx, wy, _ww, _wh) => {
        setAnchor({ x: tx - wx, y: ty - wy, width, height });
      });
      if (bounds) {
        return;
      }
      const spaceBelow = windowHeight - (ty + height);
      const spaceAbove = ty;
      if (
        spaceBelow < MIN_LIST_HEIGHT + theme.spacing.lg &&
        spaceAbove > spaceBelow
      ) {
        setPlacement((current) => ({ ...current, dropUp: true }));
      }
    });
  }

  /** External close (backdrop tap, Android back). Swallowed while the
   * opening press's trailing dispatches are still draining; a real close
   * disarms every guard so an immediate reopen is never blocked. */
  function close(): void {
    if (Date.now() < ignoreClosesUntilRef.current) {
      return;
    }
    ignoreClosesUntilRef.current = 0;
    lastToggleAtRef.current = 0;
    setOpen(false);
  }

  /** Deliberate user intent — never latched, never blocked. */
  function choose(id: string): void {
    ignoreClosesUntilRef.current = 0;
    lastToggleAtRef.current = 0;
    onSelect(id);
    setOpen(false);
  }

  function handleToggle(): void {
    if (Date.now() - lastToggleAtRef.current < DUPLICATE_PRESS_WINDOW_MS) {
      return;
    }
    if (open) {
      // Trigger-initiated: rearm the toggle guard so the closing press's
      // own duplicate dispatches cannot reopen.
      lastToggleAtRef.current = Date.now();
      ignoreClosesUntilRef.current = 0;
      setOpen(false);
    } else {
      openList();
    }
  }

  return (
    <View ref={wrapRef} testID={`${triggerTestID}-wrap`} style={styles.wrap}>
      <Pressable
        ref={triggerRef}
        testID={triggerTestID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: open }}
        style={styles.trigger}
        onPress={handleToggle}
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
        />
      ) : null}
    </View>
  );
}
