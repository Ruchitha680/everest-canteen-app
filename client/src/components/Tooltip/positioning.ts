export const EDGE_MARGIN = 12;
export const BUBBLE_MAX_WIDTH = 200;
export const GAP = 6;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type VerticalSide = 'above' | 'below';

export interface Placement {
  top: number;
  left: number;
  arrowShift: number;
  side: VerticalSide;
}

function verticalPlacement(
  trigger: Rect,
  bubbleHeight: number,
  viewportHeight: number,
  preferred: VerticalSide,
): { top: number; side: VerticalSide } {
  const above = trigger.y - bubbleHeight - GAP;
  const below = trigger.y + trigger.height + GAP;

  const fitsAbove = above >= EDGE_MARGIN;
  const fitsBelow = below + bubbleHeight <= viewportHeight - EDGE_MARGIN;

  const maxTop = Math.max(
    EDGE_MARGIN,
    viewportHeight - bubbleHeight - EDGE_MARGIN,
  );

  let side: VerticalSide;

  if (preferred === 'above') {
    side = fitsAbove ? 'above' : 'below';
  } else {
    side = fitsBelow ? 'below' : 'above';
  }

  // If neither side fits, keep the preferred side but clamp inside the viewport.
  const rawTop = side === 'above' ? above : below;
  const top = Math.max(EDGE_MARGIN, Math.min(rawTop, maxTop));

  return { top, side };
}

/**
 * Places a bubble on the requested `preferred` side when it fits, on the
 * opposite side otherwise, right-anchored to the trigger so it never spills
 * past the stepper's right edge, and clamped to the viewport either way.
 */
export function computePlacement(
  trigger: Rect,
  bubble: Rect,
  viewport: { width: number; height: number },
  preferred: VerticalSide = 'above',
): Placement {
  const bw = Math.min(bubble.width, BUBBLE_MAX_WIDTH);
  const bh = bubble.height;

  const { top, side } = verticalPlacement(
    trigger,
    bh,
    viewport.height,
    preferred,
  );

  const rightAlignedLeft = trigger.x + trigger.width - bw;
  const maxLeft = Math.max(EDGE_MARGIN, viewport.width - bw - EDGE_MARGIN);

  const left = Math.max(EDGE_MARGIN, Math.min(rightAlignedLeft, maxLeft));

  const bubbleCenter = left + bw / 2;
  const triggerCenter = trigger.x + trigger.width / 2;
  const arrowShift = triggerCenter - bubbleCenter;

  return {
    top,
    left,
    arrowShift,
    side,
  };
}
