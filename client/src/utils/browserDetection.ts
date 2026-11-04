const IPHONE_UA_PATTERN = /iPhone/;
const IPAD_UA_PATTERN = /iPad/;
const MACINTEL_PLATFORM = 'MacIntel';
const IOS_TOUCH_POINTS_MIN = 1;
const SAFARI_UA_TOKEN = /Safari\//;
const IOS_NON_SAFARI_UA_PATTERN = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|Brave\//;
const FIREFOX_UA_PATTERN = /Firefox\/|FxiOS\//;
const DESKTOP_NON_SAFARI_UA_PATTERN =
  /Chrome\/|Chromium\/|CriOS\/|Edg\/|EdgA\/|EdgiOS\/|OPR\/|OPT\/|Firefox\/|FxiOS\//;

export function isIOSWeb(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  if ((navigator.maxTouchPoints ?? 0) <= IOS_TOUCH_POINTS_MIN) {
    return false;
  }
  const userAgent = navigator.userAgent ?? '';
  if (IPHONE_UA_PATTERN.test(userAgent) || IPAD_UA_PATTERN.test(userAgent)) {
    return true;
  }

  return navigator.platform === MACINTEL_PLATFORM;
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  return (
    (navigator as { standalone?: boolean }).standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches)
  );
}

export function isIOSSafariWeb(): boolean {
  if (!isIOSWeb()) {
    return false;
  }
  const userAgent = navigator.userAgent ?? '';
  return (
    SAFARI_UA_TOKEN.test(userAgent) &&
    !IOS_NON_SAFARI_UA_PATTERN.test(userAgent)
  );
}

export function isFirefoxWeb(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return FIREFOX_UA_PATTERN.test(navigator.userAgent ?? '');
}

export function isSafariDesktopWeb(): boolean {
  if (typeof navigator === 'undefined' || isIOSWeb()) {
    return false;
  }
  const userAgent = navigator.userAgent ?? '';
  return (
    SAFARI_UA_TOKEN.test(userAgent) &&
    !DESKTOP_NON_SAFARI_UA_PATTERN.test(userAgent)
  );
}

export type IOSNotificationHint = 'open-in-safari' | 'add-to-home-screen';
export function getIOSNotificationHint(): IOSNotificationHint | null {
  if (!isIOSWeb() || isStandalonePWA()) {
    return null;
  }
  return isIOSSafariWeb() ? 'add-to-home-screen' : 'open-in-safari';
}
