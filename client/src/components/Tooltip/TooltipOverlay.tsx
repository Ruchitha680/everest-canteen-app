import { useCallback, useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import type { TooltipEntry } from './context/TooltipHost';
import { computePlacement, type Placement, type Rect } from './positioning';
import { TooltipBubble } from './TooltipBubble';

/** Positions a bubble on native from the measured trigger and bubble size. */
function NativeBubble({ entry }: { entry: TooltipEntry }) {
  const { width: vw, height: vh } = useWindowDimensions();
  const [trigger, setTrigger] = useState<Rect | null>(null);
  const [bubbleSize, setBubbleSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const remeasure = useCallback(() => {
    const node = entry.triggerRef.current as {
      measureInWindow?: (
        cb: (x: number, y: number, w: number, h: number) => void,
      ) => void;
    } | null;
    if (node?.measureInWindow) {
      node.measureInWindow((x, y, w, h) =>
        setTrigger({ x, y, width: w, height: h }),
      );
    }
  }, [entry.triggerRef]);

  useEffect(() => {
    remeasure();
    // Re-measure after a tick so layout is committed before we read it.
    const id = setTimeout(remeasure, 0);
    return () => clearTimeout(id);
  }, [remeasure]);

  const placement: Placement | null =
    trigger && bubbleSize
      ? computePlacement(
          trigger,
          { ...bubbleSize, x: 0, y: 0 },
          { width: vw, height: vh },
        )
      : null;

  // Keep the bubble invisible until both its own size and the trigger are
  // measured, so it never flashes offscreen at the fallback position.
  const placed = Boolean(placement);

  return (
    <TooltipBubble
      styles={entry.styles}
      content={entry.content}
      onLayout={(e) =>
        setBubbleSize({
          width: e.nativeEvent.layout.width,
          height: e.nativeEvent.layout.height,
        })
      }
      placement={placement ?? { left: -10000, top: -10000, arrowShift: 0 }}
      testID={`tooltip-${entry.id}-bubble`}
      extraStyle={{ opacity: placed ? 1 : 0 }}
    />
  );
}

export function TooltipOverlay({ entries }: { entries: TooltipEntry[] }) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 10000,
        elevation: 10000,
        // Pass touches through so the overlay never blocks the app beneath it.
        pointerEvents: 'box-none',
      }}
    >
      {entries.map((entry) => (
        <NativeBubble key={entry.id} entry={entry} />
      ))}
    </View>
  );
}
