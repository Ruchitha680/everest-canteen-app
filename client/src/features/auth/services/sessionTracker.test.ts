import {
  markSessionInvalidated,
  subscribeToSessionInvalidation,
  startSessionStatusPolling,
} from './sessionTracker';

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
}));

jest.mock('./sessionService', () => ({
  getSessionStatus: jest.fn(),
}));

import { getSessionStatus } from './sessionService';

const mockGetSessionStatus = jest.mocked(getSessionStatus);
const mockGetFirebaseAuth = jest.fn();

describe('sessionTracker', () => {
  const originalWindow = global.window;
  const originalLocalStorage = global.localStorage;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('markSessionInvalidated', () => {
    it('writes sentinel key to localStorage keyed by the current user uid', () => {
      const mockSetItem = jest.fn();
      Object.defineProperty(global, 'localStorage', {
        value: { setItem: mockSetItem },
        writable: true,
      });
      mockGetFirebaseAuth.mockReturnValue({
        currentUser: { uid: 'user-123' },
      });

      markSessionInvalidated();

      expect(mockSetItem).toHaveBeenCalledWith(
        'everest.sessionInvalidated.user-123',
        expect.any(String),
      );
    });

    it('does not write when there is no signed-in user', () => {
      const mockSetItem = jest.fn();
      Object.defineProperty(global, 'localStorage', {
        value: { setItem: mockSetItem },
        writable: true,
      });
      mockGetFirebaseAuth.mockReturnValue({ currentUser: null });

      markSessionInvalidated();

      expect(mockSetItem).not.toHaveBeenCalled();
    });
  });

  describe('subscribeToSessionInvalidation', () => {
    it('registers a storage event listener', () => {
      const addSpy = jest.fn();
      const removeSpy = jest.fn();
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: addSpy,
          removeEventListener: removeSpy,
        },
        writable: true,
      });

      const unsub = subscribeToSessionInvalidation('user-123', jest.fn());

      expect(addSpy).toHaveBeenCalledWith('storage', expect.any(Function));

      unsub();

      expect(removeSpy).toHaveBeenCalledWith('storage', expect.any(Function));
    });

    it('calls handler when matching storage key changes', () => {
      let storedHandler: ((event: StorageEvent) => void) | null = null;
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(
            (event: string, handler: (e: StorageEvent) => void) => {
              if (event === 'storage') {
                storedHandler = handler;
              }
            },
          ),
          removeEventListener: jest.fn(),
        },
        writable: true,
      });

      const handler = jest.fn();
      subscribeToSessionInvalidation('user-123', handler);

      storedHandler?.({
        key: 'everest.sessionInvalidated.user-123',
      } as StorageEvent);

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('does not call handler for different user key', () => {
      let storedHandler: ((event: StorageEvent) => void) | null = null;
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(
            (event: string, handler: (e: StorageEvent) => void) => {
              if (event === 'storage') {
                storedHandler = handler;
              }
            },
          ),
          removeEventListener: jest.fn(),
        },
        writable: true,
      });

      const handler = jest.fn();
      subscribeToSessionInvalidation('user-123', handler);

      storedHandler?.({
        key: 'everest.sessionInvalidated.user-456',
      } as StorageEvent);

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('startSessionStatusPolling', () => {
    it('calls handler when session is invalidated', () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'invalidated',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      jest.advanceTimersByTime(10_000);

      return Promise.resolve().then(() => {
        expect(handler).toHaveBeenCalledTimes(1);
        stop();
      });
    });

    it('does not call handler when session is active', () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'active',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      jest.advanceTimersByTime(10_000);

      return Promise.resolve().then(() => {
        expect(handler).not.toHaveBeenCalled();
        stop();
      });
    });

    it('stops polling when stop is called', () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'invalidated',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      stop();
      jest.advanceTimersByTime(10_000);

      return Promise.resolve().then(() => {
        expect(handler).not.toHaveBeenCalled();
      });
    });
  });
});
