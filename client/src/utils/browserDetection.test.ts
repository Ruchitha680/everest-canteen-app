import { isIOSWeb, shouldShowIOSHomeScreenHint } from './browserDetection';

const realMatchMedia = window.matchMedia;
const originalUserAgent = navigator.userAgent;
const originalMaxTouchPoints = navigator.maxTouchPoints;
const originalPlatform = navigator.platform;

function setUserAgent(userAgent: string): void {
  Object.defineProperty(navigator, 'userAgent', {
    value: userAgent,
    configurable: true,
  });
}

function setDeviceHints({
  maxTouchPoints,
  platform,
}: {
  maxTouchPoints: number;
  platform?: string;
}): void {
  Object.defineProperty(navigator, 'maxTouchPoints', {
    value: maxTouchPoints,
    configurable: true,
  });
  if (platform !== undefined) {
    Object.defineProperty(navigator, 'platform', {
      value: platform,
      configurable: true,
    });
  }
}

function setStandalone(matches: boolean): void {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: matches && query === '(display-mode: standalone)',
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
}

afterAll(() => {
  Object.defineProperty(navigator, 'userAgent', {
    value: originalUserAgent,
    configurable: true,
  });
  Object.defineProperty(navigator, 'maxTouchPoints', {
    value: originalMaxTouchPoints,
    configurable: true,
  });
  Object.defineProperty(navigator, 'platform', {
    value: originalPlatform,
    configurable: true,
  });
  window.matchMedia = realMatchMedia;
});

// Real iPhone/iPad report 5 touch points; desktop reports 0 and emulated
// mobile sessions report 1.
const IOS_TOUCH_POINTS = 5;

const IOS_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IOS_CHROME_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1';
const IOS_FIREFOX_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/124.0 Mobile/15E148 Safari/604.1';
const IOS_EDGE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/124.0 Mobile/15E148 Safari/604.1';
const IOS_DDG_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 DuckDuckGo/7 Safari/604.1';
const IOS_LEGACY_IPAD_UA =
  'Mozilla/5.0 (iPad; CPU OS 12_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.0 Mobile/15E148 Safari/604.1';
const IOS_IPADOS_DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

describe('isIOSWeb', () => {
  it('returns true on iOS Safari with real touch points', () => {
    setUserAgent(IOS_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(isIOSWeb()).toBe(true);
  });

  it.each([
    ['Chrome', IOS_CHROME_UA],
    ['Firefox', IOS_FIREFOX_UA],
    ['Edge', IOS_EDGE_UA],
    ['DuckDuckGo', IOS_DDG_UA],
  ])('returns true on iOS %s with real touch points', (_browser, ua) => {
    setUserAgent(ua);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(isIOSWeb()).toBe(true);
  });

  it('returns true on a legacy iPad user agent', () => {
    setUserAgent(IOS_LEGACY_IPAD_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(isIOSWeb()).toBe(true);
  });

  it('returns true on an iPad reporting a macOS desktop user agent', () => {
    setUserAgent(IOS_IPADOS_DESKTOP_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS, platform: 'MacIntel' });
    expect(isIOSWeb()).toBe(true);
  });

  it('returns false on an iPhone user agent with no touch points', () => {
    setUserAgent(IOS_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: 0, platform: 'iPhone' });
    expect(isIOSWeb()).toBe(false);
  });

  it('returns false on an iPhone user agent emulated by a desktop browser', () => {
    setUserAgent(IOS_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: 1, platform: 'MacIntel' });
    expect(isIOSWeb()).toBe(false);
  });

  it('returns false on desktop browsers', () => {
    setUserAgent(DESKTOP_CHROME_UA);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(isIOSWeb()).toBe(false);
  });

  it('returns false on Android browsers despite having touch points', () => {
    setUserAgent(ANDROID_CHROME_UA);
    setDeviceHints({
      maxTouchPoints: IOS_TOUCH_POINTS,
      platform: 'Linux armv8l',
    });
    expect(isIOSWeb()).toBe(false);
  });
});

describe('shouldShowIOSHomeScreenHint', () => {
  beforeEach(() => {
    setStandalone(false);
  });

  it('returns true in an iPhone Safari tab', () => {
    setUserAgent(IOS_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(shouldShowIOSHomeScreenHint()).toBe(true);
  });

  it('returns true in an iPhone Chrome tab', () => {
    setUserAgent(IOS_CHROME_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(shouldShowIOSHomeScreenHint()).toBe(true);
  });

  it('returns true in an iPad tab reporting a macOS desktop user agent', () => {
    setUserAgent(IOS_IPADOS_DESKTOP_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS, platform: 'MacIntel' });
    expect(shouldShowIOSHomeScreenHint()).toBe(true);
  });

  it('returns false once running as an installed Home Screen app', () => {
    setUserAgent(IOS_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    setStandalone(true);
    expect(shouldShowIOSHomeScreenHint()).toBe(false);
  });

  it('returns false on desktop browsers', () => {
    setUserAgent(DESKTOP_CHROME_UA);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(shouldShowIOSHomeScreenHint()).toBe(false);
  });

  it('returns false on Android browsers', () => {
    setUserAgent(ANDROID_CHROME_UA);
    setDeviceHints({
      maxTouchPoints: IOS_TOUCH_POINTS,
      platform: 'Linux armv8l',
    });
    expect(shouldShowIOSHomeScreenHint()).toBe(false);
  });
});
