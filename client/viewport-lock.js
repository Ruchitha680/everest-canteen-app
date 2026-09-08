/**
 * Locks the web viewport up-front so focusing or typing into any input never
 * makes the mobile browser auto-zoom the page. Android Chrome zooms into
 * fields whenever the page is zoomable; iOS Safari is handled by the 16px font
 * floor in app/global.css.
 *
 * The single-page export ships a default index.html template that ignores the
 * <meta name="viewport"> in app/+html.tsx, so this runtime patch applies the
 * lockdown for the SPA deployed to Firebase Hosting.
 */
if (typeof document !== 'undefined') {
  function applyViewportLock() {
    let meta = document.querySelector('meta[name="viewport"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'viewport');
      document.head.appendChild(meta);
    }
    meta.setAttribute(
      'content',
      'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover, shrink-to-fit=no',
    );
  }

  applyViewportLock();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyViewportLock);
  }
}
