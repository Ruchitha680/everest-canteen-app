/**
 * Expo installs the global `fetch` lazily on first access. If the first
 * access happens after a suite's tests finish (a stray fire-and-forget
 * task), that one-time load logs a warning and Jest fails the whole run
 * with "Cannot log after tests are done" even though every test passed.
 * Touching it here loads the polyfill during setup instead, swallowing
 * exactly the native-logger warning printed on the way.
 */
const originalWarn = console.warn;
console.warn = (...args) => {
  if (
    typeof args[0] === 'string' &&
    args[0].includes("'ExpoModulesCoreJSLogger'")
  ) {
    return;
  }
  originalWarn(...args);
};
try {
  void window.fetch;
} finally {
  console.warn = originalWarn;
}
