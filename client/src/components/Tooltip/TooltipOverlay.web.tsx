import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { useTooltipHost } from './context/TooltipHost';
import type { TooltipEntry } from './context/TooltipHost';
import { computePlacement, type Placement, type Rect } from './positioning';
import { TooltipBubble } from './TooltipBubble';

/**
 * Positions one bubble on web via a portal into <body> with `position: fixed`,
 * so it escapes every ancestor's `overflow: hidden`.
 */
function WebBubble({
  entry,
  onBubbleHover,
}: {
  entry: TooltipEntry;
  onBubbleHover: (id: string, hovered: boolean) => void;
}) {
  const [trigger, setTrigger] = useState<Rect | null>(null);
  const [bubbleSize, setBubbleSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 0,
  }));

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

  const placement: Placement | null =
    trigger && bubbleSize && viewport.width > 0
      ? computePlacement(
          trigger,
          { ...bubbleSize, x: 0, y: 0 },
          { width: viewport.width, height: viewport.height },
        )
      : null;

  // Keep the bubble invisible until positioned so it never flashes at the
  // fallback coordinates before the trigger and size are measured.
  const placed = Boolean(placement);

  return createPortal(
    <TooltipBubble
      styles={entry.styles}
      content={entry.content}
      onLayout={onBubbleLayout}
      placement={placement ?? { left: -10000, top: -10000, arrowShift: 0 }}
      testID={`tooltip-${entry.id}-bubble`}
      extraStyle={{ position: 'fixed', opacity: placed ? 1 : 0 }}
      interactive
      onMouseEnter={() => onBubbleHover(entry.id, true)}
      onMouseLeave={() => onBubbleHover(entry.id, false)}
    />,
    document.body,
  );
}

export function TooltipOverlay({ entries }: { entries: TooltipEntry[] }) {
  const { setBubbleHovered } = useTooltipHost();
  if (entries.length === 0) {
    return null;
  }
  return (
    <>
      {entries.map((entry) => (
        <WebBubble
          key={entry.id}
          entry={entry}
          onBubbleHover={setBubbleHovered}
        />
      ))}
    </>
  );
}
