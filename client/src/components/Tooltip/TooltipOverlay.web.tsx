import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { TooltipEntry } from './context/TooltipHost';
import { computePlacement, type Placement, type Rect } from './positioning';
import { TooltipBubble } from './TooltipBubble';

/**
 * Positions one tooltip bubble on web. The bubble is rendered through a portal
 * into <body> with `position: fixed`, so it escapes every ancestor's
 * `overflow: hidden` (the root cause of the clipped max-quantity tooltip). Its
 * position comes from the trigger's real bounding rect and is re-measured on
 * scroll and resize while visible.
 */
function WebBubble({ entry }: { entry: TooltipEntry }) {
  const [trigger, setTrigger] = useState<Rect | null>(null);
  const [bubbleSize, setBubbleSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 0,
  }));

  const bubbleRef = useRef<HTMLElement | null>(null);

  // Capture the rendered bubble's size (independent of its offscreen/onscreen
  // position) via its onLayout breakpoints.
  const onBubbleLayout = useCallback(
    (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
      setBubbleSize({
        width: e.nativeEvent.layout.width,
        height: e.nativeEvent.layout.height,
      });
    },
    [],
  );

  const remeasure = useCallback(() => {
    const triggerEl = entry.triggerRef.current as HTMLElement | null;
    if (!triggerEl) {
      setTrigger(null);
      return;
    }
    const r = triggerEl.getBoundingClientRect();
    setTrigger({ x: r.left, y: r.top, width: r.width, height: r.height });
    setViewport({ width: window.innerWidth, height: window.innerHeight });
  }, [entry.triggerRef]);

  useEffect(() => {
    remeasure();
    window.addEventListener('resize', remeasure);
    window.addEventListener('scroll', remeasure, true);
    return () => {
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('scroll', remeasure, true);
    };
  }, [remeasure]);

  void bubbleRef;

  const placement: Placement | null =
    trigger && bubbleSize && viewport.width > 0
      ? computePlacement(
          trigger,
          { ...bubbleSize, x: 0, y: 0 },
          { width: viewport.width, height: viewport.height },
        )
      : null;

  return createPortal(
    <TooltipBubble
      styles={entry.styles}
      content={entry.content}
      onLayout={onBubbleLayout}
      placement={placement ?? { left: -10000, top: -10000, arrowShift: 0 }}
      testID={`tooltip-${entry.id}-bubble`}
      extraStyle={{ position: 'fixed' }}
    />,
    document.body,
  );
}

export function TooltipOverlay({ entries }: { entries: TooltipEntry[] }) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <>
      {entries.map((entry) => (
        <WebBubble key={entry.id} entry={entry} />
      ))}
    </>
  );
}
