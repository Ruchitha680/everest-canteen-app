const IOS_UA_PATTERN = /iPhone|iPad|iPod/;
// Real Safari names itself `Version/… Safari/…` and carries no vendor token.
// Every other iOS browser embeds its own token (Chrome `CriOS`, Firefox
// `FxiOS`, Edge `EdgiOS`, Opera `OPiOS`, Google Search `GSA`, DuckDuckGo
// `Ddg`) or descends from Chromium, so those UAs are never classified as
// Safari even though they also contain `AppleWebKit` / a trailing `/Safari/`.
const NON_SAFARI_TOKENS =
  /(?:CriOS|FxiOS|EdgiOS|OPiOS|GSA|Ddg|DuckDuckGo|Brave|Chromium|Chrome|EdgA?|OPR|ua_webview)/i;
const SAFARI_SIGNATURE = /Version\/[\d.]+.*Safari\//i;

export function isIOSWeb(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    IOS_UA_PATTERN.test(navigator.userAgent ?? '')
  );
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
 * True only for Apple's own Safari browser.
 */
export function isSafari(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent ?? '';
  return SAFARI_SIGNATURE.test(ua) && !NON_SAFARI_TOKENS.test(ua);
}

export type IOSNotificationHintKind = 'safari' | 'nonSafari' | null;

/**
 * Maps the iOS browser context to the notification-install hint to show:
 * - `'safari'`    -> iOS Safari in the browser (app not installed to Home Screen)
 * - `'nonSafari'` -> iOS Chrome/Firefox/Edge/etc. that must switch to Safari
 * - `null`        -> installed as a Home Screen app (notifications work), or
 *                     non-iOS, or a non-web platform
 */
export function iosNotificationHintKind(): IOSNotificationHintKind {
  if (!isIOSWeb() || isStandalonePWA()) {
    return null;
  }
  return isSafari() ? 'safari' : 'nonSafari';
}
