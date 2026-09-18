/**
 * Locks the web viewport up-front so focusing or typing into any input never
 * makes the mobile browser auto-zoom the page. Android Chrome zooms into
 * fields whenever the page is zoomable; iOS Safari is handled by the 16px font
 * floor in app/global.css.
 *
 * The single-page export ships a default index.html template that ignores the
 * <meta name="viewport"> in app/+html.tsx, so this runtime patch applies the
 * lockdown for the SPA deployed to Firebase Hosting.
 *
 * `viewport-fit=cover` is applied only outside iOS Home Screen app mode. In a
 * standalone Home Screen app Safari's chrome is gone, so cover makes
 * env(safe-area-inset-top) resolve to the raw hardware inset (~47-59px on
 * notch/Dynamic Island iPhones) instead of the ~0-8px the browser reports.
 * The headers add that inset on top of their own padding, so they expand in
 * Home Screen mode. Leaving the viewport at the default (auto) makes iOS lay
 * the WebView out inside the safe area itself, env() resolves to 0, and the
 * headers keep exactly the height they have in the normal browser view.
 */
if (typeof document !== 'undefined') {
  // True only when this page runs as an iOS Home Screen app.
  // navigator.standalone is a legacy iOS Safari property and is always
  // undefined/false in Safari and on Android/desktop.
  const isIOSHomeScreenApp =
    typeof navigator !== 'undefined' && navigator.standalone === true;

  function buildViewportContent() {
    const parts = [
      'width=device-width',
      'initial-scale=1',
      'maximum-scale=1',
      'minimum-scale=1',
      'user-scalable=no',
      'shrink-to-fit=no',
    ];
    if (!isIOSHomeScreenApp) {
      parts.push('viewport-fit=cover');
    }
    return parts.join(', ');
  }

  function applyViewportLock() {
    let meta = document.querySelector('meta[name="viewport"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'viewport');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', buildViewportContent());
  }

  applyViewportLock();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyViewportLock);
  }
}
