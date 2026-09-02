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

/**
 * Lightweight tooltip. It appears while the wrapped node is hovered (web) or
 * pressed (mobile) so a full explanation can be shown on demand without
 * permanently cluttering the UI. Callers that need the bubble locked on can
 * pass the `visible` prop. Note: a visually-disabled trigger stays interactive
 * (see QuantityStepper) so it can still fire these pointer events.
 *
 * While shown, the tooltip registers itself with the root TooltipHost, which
 * paints the bubble in a root-level overlay that escapes any card's
 * `overflow: hidden`. The overlay positions it from the trigger's real bounds
 * with viewport collision handling, so it never renders clipped at a card or
 * screen edge.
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
  const show = visible || pressed || hovered;

  const hookId = useId();
  const hostId = `${testID}:${hookId}`;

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

  // On native, the touch responder is granted to the deepest pressable, so an
  // inner stepper Pressable swallows presses (and `onPressIn`) that would
  // otherwise reach this Tooltip's own Pressable wrapper. To surface the
  // tooltip there reliably, we also attach the press/hover handlers directly
  // onto the wrapped node so the exact Pressable the user touches fires them.
  // The outer trigger Pressable is kept for web hover and as the positioned
  // anchor target for the overlay.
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
