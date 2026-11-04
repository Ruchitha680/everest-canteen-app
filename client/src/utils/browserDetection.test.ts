import {
  getIOSNotificationHint,
  isFirefoxWeb,
  isIOSWeb,
  isIOSSafariWeb,
  isSafariDesktopWeb,
} from './browserDetection';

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
const DESKTOP_SAFARI_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
const DESKTOP_FIREFOX_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:124.0) Gecko/20100101 Firefox/124.0';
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

describe('isIOSSafariWeb', () => {
  it.each([
    ['Safari', IOS_SAFARI_UA],
    ['DuckDuckGo', IOS_DDG_UA],
  ])('returns true on iOS %s', (_browser, ua) => {
    setUserAgent(ua);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(isIOSSafariWeb()).toBe(true);
  });

  it.each([
    ['Chrome', IOS_CHROME_UA],
    ['Firefox', IOS_FIREFOX_UA],
    ['Edge', IOS_EDGE_UA],
  ])('returns false on iOS %s', (_browser, ua) => {
    setUserAgent(ua);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(isIOSSafariWeb()).toBe(false);
  });

  it('returns true on an iPad reporting a macOS desktop user agent', () => {
    setUserAgent(IOS_IPADOS_DESKTOP_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS, platform: 'MacIntel' });
    expect(isIOSSafariWeb()).toBe(true);
  });

  it('returns false on a desktop browser', () => {
    setUserAgent(DESKTOP_CHROME_UA);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(isIOSSafariWeb()).toBe(false);
  });

  it('returns false on Android browsers despite having touch points', () => {
    setUserAgent(ANDROID_CHROME_UA);
    setDeviceHints({
      maxTouchPoints: IOS_TOUCH_POINTS,
      platform: 'Linux armv8l',
    });
    expect(isIOSSafariWeb()).toBe(false);
  });
});

describe('isFirefoxWeb', () => {
  it('returns true on desktop Firefox', () => {
    setUserAgent(DESKTOP_FIREFOX_UA);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(isFirefoxWeb()).toBe(true);
  });

  it('returns true on iOS Firefox', () => {
    setUserAgent(IOS_FIREFOX_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(isFirefoxWeb()).toBe(true);
  });

  it.each([
    ['desktop Safari', DESKTOP_SAFARI_UA],
    ['desktop Chrome', DESKTOP_CHROME_UA],
    ['iOS Safari', IOS_SAFARI_UA],
  ])('returns false on %s', (_browser, ua) => {
    setUserAgent(ua);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(isFirefoxWeb()).toBe(false);
  });
});

describe('isSafariDesktopWeb', () => {
  it('returns true on desktop Safari', () => {
    setUserAgent(DESKTOP_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(isSafariDesktopWeb()).toBe(true);
  });

  it.each([
    ['desktop Chrome', DESKTOP_CHROME_UA],
    ['desktop Firefox', DESKTOP_FIREFOX_UA],
  ])('returns false on %s', (_browser, ua) => {
    setUserAgent(ua);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(isSafariDesktopWeb()).toBe(false);
  });

  it('returns false on iOS Safari', () => {
    setUserAgent(IOS_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(isSafariDesktopWeb()).toBe(false);
  });

  it('returns false on an iPad reporting a macOS desktop user agent', () => {
    setUserAgent(IOS_IPADOS_DESKTOP_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS, platform: 'MacIntel' });
    expect(isSafariDesktopWeb()).toBe(false);
  });
});

describe('getIOSNotificationHint', () => {
  beforeEach(() => {
    setStandalone(false);
  });

  it.each([
    ['Chrome', IOS_CHROME_UA],
    ['Firefox', IOS_FIREFOX_UA],
    ['Edge', IOS_EDGE_UA],
  ])('asks iOS %s users to open the app in Safari', (_browser, ua) => {
    setUserAgent(ua);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(getIOSNotificationHint()).toBe('open-in-safari');
  });

  it.each([
    ['Safari', IOS_SAFARI_UA],
    ['DuckDuckGo', IOS_DDG_UA],
  ])('asks iOS %s users to add the app to the Home Screen', (_browser, ua) => {
    setUserAgent(ua);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    expect(getIOSNotificationHint()).toBe('add-to-home-screen');
  });

  it('asks an iPad reporting a macOS desktop user agent to add the app to the Home Screen', () => {
    setUserAgent(IOS_IPADOS_DESKTOP_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS, platform: 'MacIntel' });
    expect(getIOSNotificationHint()).toBe('add-to-home-screen');
  });

  it('returns null once running as an installed Home Screen app', () => {
    setUserAgent(IOS_SAFARI_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    setStandalone(true);
    expect(getIOSNotificationHint()).toBeNull();
  });

  it('returns null for an iOS third-party browser installed to the Home Screen', () => {
    setUserAgent(IOS_CHROME_UA);
    setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
    setStandalone(true);
    expect(getIOSNotificationHint()).toBeNull();
  });

  it('returns null on desktop browsers', () => {
    setUserAgent(DESKTOP_CHROME_UA);
    setDeviceHints({ maxTouchPoints: 0 });
    expect(getIOSNotificationHint()).toBeNull();
  });

  it('returns null on Android browsers', () => {
    setUserAgent(ANDROID_CHROME_UA);
    setDeviceHints({
      maxTouchPoints: IOS_TOUCH_POINTS,
      platform: 'Linux armv8l',
    });
    expect(getIOSNotificationHint()).toBeNull();
  });
});
