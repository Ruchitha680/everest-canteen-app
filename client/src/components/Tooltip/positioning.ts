export const EDGE_MARGIN = 12;
export const BUBBLE_MAX_WIDTH = 200;
export const GAP = 6;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Placement {
  top: number;
  left: number;
  arrowShift: number;
}

export function computePlacement(
  trigger: Rect,
  bubble: Rect,
  viewport: { width: number; height: number },
): Placement {
  const bw = Math.min(bubble.width, BUBBLE_MAX_WIDTH);
  const bh = bubble.height;
  const preferredTop = trigger.y - bh - GAP;
  const fitsAbove = preferredTop >= EDGE_MARGIN;
  const top = fitsAbove
    ? preferredTop
    : Math.min(
        trigger.y + trigger.height + GAP,
        Math.max(EDGE_MARGIN, viewport.height - bh - EDGE_MARGIN),
      );

  const rightAlignedLeft = trigger.x + trigger.width - bw;
  const maxLeft = Math.max(EDGE_MARGIN, viewport.width - bw - EDGE_MARGIN);
  const left = Math.max(EDGE_MARGIN, Math.min(rightAlignedLeft, maxLeft));
  const bubbleCenter = left + bw / 2;
  const triggerCenter = trigger.x + trigger.width / 2;
  const arrowShift = triggerCenter - bubbleCenter;

  return { top, left, arrowShift };
}
