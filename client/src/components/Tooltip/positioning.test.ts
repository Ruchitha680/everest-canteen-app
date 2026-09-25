import {
  BUBBLE_MAX_WIDTH,
  EDGE_MARGIN,
  GAP,
  computePlacement,
} from './positioning';

const viewport = { width: 400, height: 800 };
const bubble = { x: 0, y: 0, width: 160, height: 40 };

describe('computePlacement', () => {
  it('places the bubble above the trigger by default', () => {
    const placement = computePlacement(
      { x: 300, y: 200, width: 80, height: 32 },
      bubble,
      viewport,
    );

    expect(placement.side).toBe('above');
    expect(placement.top).toBe(200 - bubble.height - GAP);
  });

  it('places the bubble below the trigger when below is preferred', () => {
    const placement = computePlacement(
      { x: 300, y: 200, width: 80, height: 32 },
      bubble,
      viewport,
      'below',
    );

    expect(placement.side).toBe('below');
    expect(placement.top).toBe(200 + 32 + GAP);
  });

  it('flips above when the preferred below side has no room', () => {
    const placement = computePlacement(
      { x: 300, y: 760, width: 80, height: 32 },
      bubble,
      viewport,
      'below',
    );

    expect(placement.side).toBe('above');
  });

  it('flips below when the preferred above side has no room', () => {
    const placement = computePlacement(
      { x: 300, y: 4, width: 80, height: 32 },
      bubble,
      viewport,
      'above',
    );

    expect(placement.side).toBe('below');
  });

  it('clamps the bubble inside the viewport when neither side fits', () => {
    const placement = computePlacement(
      { x: 300, y: 0, width: 80, height: 32 },
      bubble,
      { width: 400, height: 50 },
      'below',
    );

    expect(placement.top).toBe(EDGE_MARGIN);
  });

  it('right-anchors the bubble and keeps the arrow on the trigger', () => {
    const placement = computePlacement(
      { x: 300, y: 200, width: 80, height: 32 },
      bubble,
      viewport,
      'below',
    );

    expect(placement.left).toBe(300 + 80 - bubble.width);
    expect(placement.arrowShift).toBe(
      300 + 80 / 2 - (placement.left + bubble.width / 2),
    );
  });

  it('never spills past the viewport horizontally', () => {
    const placement = computePlacement(
      { x: 0, y: 200, width: 40, height: 32 },
      { ...bubble, width: BUBBLE_MAX_WIDTH + 100 },
      viewport,
      'below',
    );

    expect(placement.left).toBeGreaterThanOrEqual(EDGE_MARGIN);
    expect(placement.left + BUBBLE_MAX_WIDTH).toBeLessThanOrEqual(
      viewport.width - EDGE_MARGIN,
    );
  });
});
