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

/**
 * Compute where to place a tooltip bubble for a given trigger rect and bubble
 * size, keeping it fully on-screen. Preferred placement is above the trigger,
 * right-anchored so it never spills past the trigger's right edge (the stepper
 * hugs the card's bottom-right). Flips below when there is no room above, and
 * shifts horizontally only as far as needed to stay within the viewport.
 */
export function computePlacement(
  trigger: Rect,
  bubble: Rect,
  viewport: { width: number; height: number },
): Placement {
  const bw = Math.min(bubble.width, BUBBLE_MAX_WIDTH);
  const bh = bubble.height;

  // Vertical: prefer above, flip below when there isn't room.
  const preferredTop = trigger.y - bh - GAP;
  const fitsAbove = preferredTop >= EDGE_MARGIN;
  const top = fitsAbove
    ? preferredTop
    : Math.min(
        trigger.y + trigger.height + GAP,
        Math.max(EDGE_MARGIN, viewport.height - bh - EDGE_MARGIN),
      );

  // Horizontal: right-anchor to the trigger, clamp within the viewport.
  const rightAlignedLeft = trigger.x + trigger.width - bw;
  const maxLeft = Math.max(EDGE_MARGIN, viewport.width - bw - EDGE_MARGIN);
  const left = Math.max(EDGE_MARGIN, Math.min(rightAlignedLeft, maxLeft));

  // Keep the arrow pointing at the trigger's center even when the bubble is
  // right-anchored rather than centered over it.
  const bubbleCenter = left + bw / 2;
  const triggerCenter = trigger.x + trigger.width / 2;
  const arrowShift = triggerCenter - bubbleCenter;

  return { top, left, arrowShift };
}
