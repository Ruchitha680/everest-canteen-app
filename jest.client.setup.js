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

const React = require('react');
const defaultInsets = { top: 0, bottom: 0, left: 0, right: 0 };
jest.mock('react-native-safe-area-context', () => {
  const inset = { ...defaultInsets };
  return {
    ...jest.requireActual('react-native-safe-area-context'),
    SafeAreaProvider: ({ children }) => children,
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 393, height: 852, ...defaultInsets }),
  };
});

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
    Soft: 'soft',
    Rigid: 'rigid',
  },
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
  selectionAsync: jest.fn(() => Promise.resolve()),
}));
