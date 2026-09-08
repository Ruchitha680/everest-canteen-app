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

  // Stay open while the pointer is over the bubble too (web), so moving from
  // the trigger onto the bubble to read it never closes (and flickers) it.
  const show = visible || pressed || hovered || host.isBubbleHovered(hostId);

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
