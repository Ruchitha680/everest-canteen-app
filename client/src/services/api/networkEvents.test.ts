import {
  emitNetworkRequestFailed,
  onNetworkRequestFailed,
} from './networkEvents';

describe('networkEvents (014-offline-screen)', () => {
  it('invokes a single subscriber on emit', () => {
    const listener = jest.fn();
    onNetworkRequestFailed(listener);

    emitNetworkRequestFailed();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('invokes every subscriber on emit', () => {
    const first = jest.fn();
    const second = jest.fn();
    onNetworkRequestFailed(first);
    onNetworkRequestFailed(second);

    emitNetworkRequestFailed();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('stops notifying a subscriber after unsubscribe', () => {
    const listener = jest.fn();
    const unsubscribe = onNetworkRequestFailed(listener);

    unsubscribe();
    emitNetworkRequestFailed();

    expect(listener).not.toHaveBeenCalled();
  });

  it('is a no-op when nothing is subscribed', () => {
    expect(() => emitNetworkRequestFailed()).not.toThrow();
  });
});
