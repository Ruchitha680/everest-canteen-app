import {
  cloneElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, Pressable, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './Tooltip.styles';
import { useTooltipHost } from './context/TooltipHost';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  visible?: boolean;
  testID?: string;
}

// How long the tooltip stays on screen after the trigger stops being engaged
// (finger lifted / pointer leaves). This absorbs quick taps and mid-measure
// re-renders so the bubble never blinks on/off — on mobile it mirrors the web
// "open while engaged" feel by keeping the message readable for a moment.
const MIN_VISIBLE_MS = 1000;

/**
 * Tooltip shown on hover (web) or press (mobile) of the wrapped node. When
 * visible it registers with the root TooltipHost, which paints the bubble in a
 * root-level overlay that escapes any ancestor's `overflow: hidden`.
 */
export function Tooltip({
  content,
  children,
  visible = false,
  testID = 'tooltip',
}: TooltipProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const host = useTooltipHost();
  const triggerRef = useRef<React.ElementRef<typeof Pressable>>(null);
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);

  const hookId = useId();
  const hostId = `${testID}:${hookId}`;

  // Stay open while the pointer is over the trigger or the bubble (web), and
  // for a short grace after the finger/pointer lifts (mobile) so it never
  // blinks on and off. `engaged` is the live trigger state; `held` latches it
  // open for a minimum display time after the trigger disengages.
  const engaged = visible || pressed || hovered || host.isBubbleHovered(hostId);
  const [held, setHeld] = useState(false);
  const show = engaged || held;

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

  const webHoverProps =
    Platform.OS === 'web'
      ? {
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
        }
      : {};

  useEffect(() => {
    if (!show || !content) {
      return undefined;
    }
    host.register({ id: hostId, content, styles, triggerRef });
    return () => host.unregister(hostId);
  }, [show, content, styles, host, hostId]);

  // Attach the press/hover handlers to the wrapped node too: on native the
  // responder goes to the innermost Pressable, so an inner stepper button
  // would otherwise swallow the tooltip's own press detection.
  const childHandlers = {
    onPressIn: () => setPressed(true),
    onPressOut: () => setPressed(false),
    ...webHoverProps,
  } as Record<string, unknown>;
  const augmentedChild = cloneElement(
    children as React.ReactElement,
    childHandlers,
  );

  return (
    <View testID={testID} style={styles.wrapper} collapsable={false}>
      <Pressable
        testID={`${testID}-trigger`}
        ref={triggerRef}
        accessible
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        {...webHoverProps}
      >
        {augmentedChild}
      </Pressable>
    </View>
  );
}
