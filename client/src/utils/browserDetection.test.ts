import { iosNotificationHintKind } from './browserDetection';

const realMatchMedia = window.matchMedia;
const originalUserAgent = navigator.userAgent;

function setUserAgent(userAgent: string): void {
  Object.defineProperty(navigator, 'userAgent', {
    value: userAgent,
    configurable: true,
  });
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
  window.matchMedia = realMatchMedia;
});

describe('iosNotificationHintKind', () => {
  beforeEach(() => {
    setStandalone(false);
  });

  const iOS_Safari_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const iOS_Chrome_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1';
  const iOS_Firefox_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/124.0 Mobile/15E148 Safari/604.1';
  const iOS_Edge_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/124.0 Mobile/15E148 Safari/604.1';
  const iOS_DDG_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 DuckDuckGo/7 Safari/604.1';
  const desktop_Chrome_UA =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  const android_Chrome_UA =
    'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

  it('returns safari on iOS Safari not installed', () => {
    setUserAgent(iOS_Safari_UA);
    expect(iosNotificationHintKind()).toBe('safari');
  });

  it.each([
    ['Chrome', iOS_Chrome_UA],
    ['Firefox', iOS_Firefox_UA],
    ['Edge', iOS_Edge_UA],
    ['DuckDuckGo', iOS_DDG_UA],
  ])('returns nonSafari on iOS %s', (_browser, ua) => {
    setUserAgent(ua);
    expect(iosNotificationHintKind()).toBe('nonSafari');
  });

  it('returns null on iOS Safari when installed as a standalone app', () => {
    setUserAgent(iOS_Safari_UA);
    setStandalone(true);
    expect(iosNotificationHintKind()).toBeNull();
  });

  it('returns null on desktop browsers', () => {
    setUserAgent(desktop_Chrome_UA);
    expect(iosNotificationHintKind()).toBeNull();
  });

  it('returns null on Android browsers', () => {
    setUserAgent(android_Chrome_UA);
    expect(iosNotificationHintKind()).toBeNull();
  });

  it('returns null for a non-iOS Safari-like user agent', () => {
    setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    );
    expect(iosNotificationHintKind()).toBeNull();
  });
});
