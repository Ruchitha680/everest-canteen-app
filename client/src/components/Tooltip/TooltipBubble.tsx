import { Text, View } from 'react-native';
import type { LayoutChangeEvent, MouseEvent } from 'react-native';

import type { TooltipStyles } from './Tooltip.styles';

type WebBubbleHandlers = {
  onMouseEnter?: (event: MouseEvent) => void;
  onMouseLeave?: (event: MouseEvent) => void;
};

/** Shared bubble body with a bottom arrow that tracks the trigger horizontally. */
export function TooltipBubble({
  styles,
  content,
  placement,
  testID,
  onLayout,
  extraStyle,
  interactive = false,
  onMouseEnter,
  onMouseLeave,
}: {
  styles: TooltipStyles;
  content: string;
  placement: { left: number; top: number; arrowShift: number };
  testID?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  extraStyle?: Record<string, unknown>;
  /** When true the bubble receives pointer events (web hover); on native it
   *  must stay touch-transparent so a held press keeps working. */
  interactive?: boolean;
} & WebBubbleHandlers) {
  return (
    <View
      testID={testID}
      onLayout={onLayout}
      {...({ onMouseEnter, onMouseLeave } as WebBubbleHandlers)}
      style={[
        styles.bubblePlain,
        { left: placement.left, top: placement.top },
        interactive ? { pointerEvents: 'auto' } : { pointerEvents: 'none' },
        extraStyle,
      ]}
    >
      <View
        style={[
          styles.arrow,
          placement.arrowShift !== 0 && {
            transform: [{ translateX: placement.arrowShift }],
          },
        ]}
      />
      <Text style={styles.text}>{content}</Text>
    </View>
  );
}
