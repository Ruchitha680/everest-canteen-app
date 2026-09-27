const IPHONE_UA_PATTERN = /iPhone/;
const IPAD_UA_PATTERN = /iPad/;
const MACINTEL_PLATFORM = 'MacIntel';
const IOS_TOUCH_POINTS_MIN = 1;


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

export function shouldShowIOSHomeScreenHint(): boolean {
  return isIOSWeb() && !isStandalonePWA();
}
