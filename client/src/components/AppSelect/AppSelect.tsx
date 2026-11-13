import { AppText as Text } from '../AppText/AppText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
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
  triggerTestID: string;
  accessibilityLabel?: string;
  boundsRef?: React.RefObject<View | null>;
  onSelect: (id: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const MIN_LIST_HEIGHT = 160;
const MIN_USEFUL_SPACE_BELOW = 132;
const MAX_LIST_HEIGHT = dimensions.dropdownListMaxHeight;
const DUPLICATE_PRESS_WINDOW_MS = 300;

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

export function AppSelect({
  value,
  options,
  placeholder,
  triggerTestID,
  accessibilityLabel,
  boundsRef,
  onSelect,
  open,
  onOpenChange,
}: AppSelectProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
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
  const [backdropRect, setBackdropRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const triggerRef = useRef<View>(null);
  const wrapRef = useRef<View>(null);
  const lastToggleAtRef = useRef(0);
  const ignoreClosesUntilRef = useRef(0);
  const { height: windowHeight } = useWindowDimensions();

  const selectedLabel = useMemo(
    () => options.find((option) => option.id === value)?.label ?? placeholder,
    [options, value, placeholder],
  );

  useEffect(() => {
    if (open === false) {
      ignoreClosesUntilRef.current = 0;
      lastToggleAtRef.current = 0;
    }
  }, [open]);

  function requestOpenChange(next: boolean): void {
    if (open !== undefined) {
      onOpenChange?.(next);
    } else {
      setInternalOpen(next);
    }
  }

  function openList(): void {
    lastToggleAtRef.current = Date.now();
    ignoreClosesUntilRef.current = Date.now() + DUPLICATE_PRESS_WINDOW_MS;
    requestOpenChange(true);
    setAnchor(null);
    setBackdropRect(null);
    setPlacement({ dropUp: false, maxListHeight: MAX_LIST_HEIGHT });
    triggerRef.current?.measureInWindow((tx, ty, width, height) => {
      wrapRef.current?.measureInWindow((wx, wy, _ww, _wh) => {
        setAnchor({ x: tx - wx, y: ty - wy, width, height });
        const bounds = boundsRef?.current;
        if (!bounds) {
          return;
        }
        bounds.measureInWindow((bx, by, bw, bh) => {
          setPlacement(resolvePlacement(ty, height, by, bh, theme.spacing.xs));
          setBackdropRect({
            left: bx - wx,
            top: by - wy,
            width: bw,
            height: bh,
          });
        });
      });
      const bounds = boundsRef?.current;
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

  function close(): void {
    if (Date.now() < ignoreClosesUntilRef.current) {
      return;
    }
    ignoreClosesUntilRef.current = 0;
    lastToggleAtRef.current = 0;
    requestOpenChange(false);
  }

  function choose(id: string): void {
    ignoreClosesUntilRef.current = 0;
    lastToggleAtRef.current = 0;
    onSelect(id);
    requestOpenChange(false);
  }

  function handleToggle(): void {
    if (Date.now() - lastToggleAtRef.current < DUPLICATE_PRESS_WINDOW_MS) {
      return;
    }
    if (isOpen) {
      lastToggleAtRef.current = Date.now();
      ignoreClosesUntilRef.current = 0;
      requestOpenChange(false);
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
        accessibilityState={{ expanded: isOpen }}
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
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={theme.typography.size.md}
          color={theme.colors.textSecondary}
        />
      </Pressable>
      {isOpen ? (
        <AppSelectDropdown
          anchor={anchor}
          placement={placement}
          options={options}
          value={value}
          triggerTestID={triggerTestID}
          backdropRect={backdropRect}
          onChoose={choose}
          onClose={close}
        />
      ) : null}
    </View>
  );
}
