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

const MIN_VISIBLE_MS = 1000;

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
