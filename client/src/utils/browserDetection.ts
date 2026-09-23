const IOS_UA_PATTERN = /iPhone|iPad|iPod/;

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

export function isSafari(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent ?? '';
  return SAFARI_SIGNATURE.test(ua) && !NON_SAFARI_TOKENS.test(ua);
}

export type IOSNotificationHintKind = 'safari' | 'nonSafari' | null;

export function iosNotificationHintKind(): IOSNotificationHintKind {
  if (!isIOSWeb() || isStandalonePWA()) {
    return null;
  }
  return isSafari() ? 'safari' : 'nonSafari';
}
