import { AppText as Text } from '../AppText/AppText';
import { View, type StyleProp, type TextStyle } from 'react-native';
import type { LayoutChangeEvent, MouseEvent } from 'react-native';

import type { VerticalSide } from './positioning';
import type { TooltipStyles } from './Tooltip.styles';

type WebBubbleHandlers = {
  onMouseEnter?: (event: MouseEvent) => void;
  onMouseLeave?: (event: MouseEvent) => void;
};

export interface TooltipBubblePlacement {
  left: number;
  top: number;
  arrowShift: number;
  side: VerticalSide;
}

export function TooltipBubble({
  styles,
  content,
  placement,
  testID,
  onLayout,
  extraStyle,
  maxWidth,
  interactive = false,
  textStyle,
  onMouseEnter,
  onMouseLeave,
}: {
  styles: TooltipStyles;
  content: string;
  placement: TooltipBubblePlacement;
  testID?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  extraStyle?: Record<string, unknown>;
  maxWidth?: number;
  interactive?: boolean;
  textStyle?: StyleProp<TextStyle>;
} & WebBubbleHandlers) {
  return (
    <View
      testID={testID}
      onLayout={onLayout}
      {...({ onMouseEnter, onMouseLeave } as WebBubbleHandlers)}
      style={[
        styles.bubblePlain,
        maxWidth !== undefined && { maxWidth },
        { left: placement.left, top: placement.top },
        interactive ? { pointerEvents: 'auto' } : { pointerEvents: 'none' },
        extraStyle,
      ]}
    >
      <View
        style={[
          styles.arrow,
          placement.side === 'below' ? styles.arrowBelow : styles.arrowAbove,
          placement.arrowShift !== 0 && {
            transform: [{ translateX: placement.arrowShift }],
          },
        ]}
      />
      <Text style={[styles.text, textStyle]}>{content}</Text>
    </View>
  );
}
