import { Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';

import type { TooltipStyles } from './Tooltip.styles';

/**
 * Shared visual for a tooltip bubble: the styled body with a bottom arrow that
 * can be shifted horizontally to keep pointing at the trigger when the bubble
 * is anchored left/right rather than centered over it.
 */
export function TooltipBubble({
  styles,
  content,
  placement,
  testID,
  onLayout,
  extraStyle,
}: {
  styles: TooltipStyles;
  content: string;
  placement: { left: number; top: number; arrowShift: number };
  testID?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  extraStyle?: Record<string, unknown>;
}) {
  return (
    <View
      testID={testID}
      onLayout={onLayout}
      style={[
        styles.bubblePlain,
        { left: placement.left, top: placement.top },
        { pointerEvents: 'none' },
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
