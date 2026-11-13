import {
  cloneElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  Pressable,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './Tooltip.styles';
import { useTooltipHost } from './context/TooltipHost';
import type { VerticalSide } from './positioning';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  visible?: boolean;
  placement?: VerticalSide;
  autoHideMs?: number;
  maxWidth?: number;
  anchorRef?: React.RefObject<unknown>;
  testID?: string;
  wrapperStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const MIN_VISIBLE_MS = 1000;
const DEFAULT_AUTO_HIDE_MS = 2000;

export function Tooltip({
  content,
  children,
  visible = false,
  placement = 'above',
  autoHideMs = DEFAULT_AUTO_HIDE_MS,
  maxWidth,
  anchorRef,
  testID = 'tooltip',
  wrapperStyle,
  textStyle,
}: TooltipProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const host = useTooltipHost();
  const triggerRef = useRef<React.ElementRef<typeof Pressable>>(null);
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const hookId = useId();
  const hostId = `${testID}:${hookId}`;

  const triggerEngaged = pressed || hovered || host.isBubbleHovered(hostId);
  const engaged = visible || triggerEngaged;
  const [held, setHeld] = useState(false);
  const show = visible || (!dismissed && (triggerEngaged || held));

  useEffect(() => {
    if (engaged) {
      setHeld(true);
      return undefined;
    }
    if (held) {
      const t = setTimeout(() => setHeld(false), MIN_VISIBLE_MS);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [engaged, held]);

  useEffect(() => {
    if (visible || dismissed || !triggerEngaged || autoHideMs <= 0) {
      return undefined;
    }
    const t = setTimeout(() => setDismissed(true), autoHideMs);
    return () => clearTimeout(t);
  }, [visible, dismissed, triggerEngaged, autoHideMs]);

  useEffect(() => {
    if (!dismissed || visible || triggerEngaged || held) {
      return undefined;
    }
    setDismissed(false);
    return undefined;
  }, [dismissed, visible, triggerEngaged, held]);

  const engage = () => {
    setDismissed(false);
  };

  const webHoverProps =
    Platform.OS === 'web'
      ? {
          onMouseEnter: () => {
            engage();
            setHovered(true);
          },
          onMouseLeave: () => setHovered(false),
        }
      : {};

  useEffect(() => {
    if (!show || !content) {
      return undefined;
    }
    host.register({
      id: hostId,
      content,
      styles,
      triggerRef: anchorRef ?? triggerRef,
      textStyle,
      placement,
      maxWidth,
    });
    return () => host.unregister(hostId);
  }, [
    show,
    content,
    styles,
    host,
    hostId,
    anchorRef,
    textStyle,
    placement,
    maxWidth,
  ]);

  const pressIn = () => {
    engage();
    setPressed(true);
  };
  const pressOut = () => setPressed(false);

  const childHandlers = {
    onPressIn: pressIn,
    onPressOut: pressOut,
    ...webHoverProps,
  } as Record<string, unknown>;
  const augmentedChild = cloneElement(
    children as React.ReactElement,
    childHandlers,
  );

  return (
    <View
      testID={testID}
      style={[styles.wrapper, wrapperStyle]}
      collapsable={false}
    >
      <Pressable
        testID={`${testID}-trigger`}
        ref={triggerRef}
        accessible
        onPressIn={pressIn}
        onPressOut={pressOut}
        {...webHoverProps}
      >
        {augmentedChild}
      </Pressable>
    </View>
  );
}
