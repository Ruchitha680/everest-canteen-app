import { act, createElement } from 'react';
import { useWindowDimensions } from 'react-native';
import renderer from 'react-test-renderer';

import { BREAKPOINTS, scale, useResponsive } from './responsive';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 1280, height: 800 })),
}));

const mockDimensions = useWindowDimensions as jest.Mock;

interface Probe {
  width: number;
  height: number;
  scaled: number;
  isCompact: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
}

function probe(width: number): Probe {
  let captured: Probe | undefined;
  const ProbeView = () => {
    const r = useResponsive();
    captured = {
      width: r.width,
      height: r.height,
      scaled: r.scale(100),
      isCompact: r.isCompact,
      isPhone: r.isPhone,
      isTablet: r.isTablet,
      isDesktop: r.isDesktop,
    };
    return null;
  };
  act(() => {
    renderer.create(createElement(ProbeView));
  });
  if (!captured) {
    throw new Error(`probe never matched width ${width}`);
  }
  return captured;
}

describe('scale', () => {
  it('scales proportionally to the reference width', () => {
    expect(scale(480, 100)).toBe(100);
    expect(scale(400, 100)).toBe(83);
    expect(scale(600, 100)).toBe(100);
  });

  it('clamps to the min bound and caps growth at 1.0', () => {
    expect(scale(100, 100)).toBe(80);
    expect(scale(2000, 100)).toBe(100);
  });
});

describe('useResponsive', () => {
  it('classifies phone / tablet / desktop widths and scales sizes', () => {
    mockDimensions.mockReturnValue({
      width: BREAKPOINTS.tablet,
      height: 800,
    });
    const tablet = probe(BREAKPOINTS.tablet);
    expect(tablet.isCompact).toBe(true);
    expect(tablet.isPhone).toBe(false);
    expect(tablet.isTablet).toBe(true);
    expect(tablet.isDesktop).toBe(false);

    mockDimensions.mockReturnValue({ width: 390, height: 800 });
    const phone = probe(390);
    expect(phone.isCompact).toBe(true);
    expect(phone.isPhone).toBe(true);
    expect(phone.isTablet).toBe(false);
    expect(phone.isDesktop).toBe(false);

    mockDimensions.mockReturnValue({ width: 1280, height: 800 });
    const desktop = probe(1280);
    expect(desktop.isCompact).toBe(false);
    expect(desktop.isPhone).toBe(false);
    expect(desktop.isTablet).toBe(false);
    expect(desktop.isDesktop).toBe(true);
  });
});
