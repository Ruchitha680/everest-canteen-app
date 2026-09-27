const IPHONE_UA_PATTERN = /iPhone/;
const IPAD_UA_PATTERN = /iPad/;
const MACINTEL_PLATFORM = 'MacIntel';
const IOS_TOUCH_POINTS_MIN = 1;

/**
 * True only for a real iPhone/iPad browser tab.
 *
 * A user agent alone is not enough: it is plain text any client can send, so
 * desktop browsers running iPhone device emulation (and automated test
 * browsers) would pass a `/iPhone/` check and be told to add themselves to a
 * Home Screen. `navigator.maxTouchPoints` closes that gap — real iPhone/iPad
 * report 5, desktop reports 0, and emulated mobile sessions report 1.
 */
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
  // iPadOS 13+ reports a macOS desktop user agent, so the name never appears.
  // A multi-touch Mac is the only other way to reach this point. This assumes
  // no touch-screen Macs exist, which is Apple's current position.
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

/**
 * iOS only delivers web push to a web app that has been added to the Home
 * Screen, so the install hint is only meaningful in a browser tab on a real
 * iPhone/iPad. Once the app is running from the Home Screen there is nothing
 * left to install and the hint must disappear.
 */
export function shouldShowIOSHomeScreenHint(): boolean {
  return isIOSWeb() && !isStandalonePWA();
}
