if (typeof document !== 'undefined') {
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
