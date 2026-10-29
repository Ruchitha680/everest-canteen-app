import { subscribeWithRealtimeRecovery } from './realtimeRecovery';

describe('subscribeWithRealtimeRecovery', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses HTTP during listener failure and returns to realtime after reconnecting', async () => {
    jest.useFakeTimers();
    const listeners: Array<{
      onValue: (value: string[]) => void;
      onError: () => void;
    }> = [];
    const stops: jest.Mock[] = [];
    const subscribe = jest.fn(
      (onValue: (value: string[]) => void, onError: () => void) => {
        listeners.push({ onValue, onError });
        const stop = jest.fn();
        stops.push(stop);
        return stop;
      },
    );
    const refresh = jest.fn().mockResolvedValue(['http']);
    const onValue = jest.fn();
    const unsubscribe = subscribeWithRealtimeRecovery({
      subscribe,
      refresh,
      onValue,
    });

    listeners[0]!.onError();
    await Promise.resolve();
    await Promise.resolve();

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onValue).toHaveBeenCalledWith(['http'], 'fallback');

    jest.advanceTimersByTime(5_000);
    expect(subscribe).toHaveBeenCalledTimes(2);

    listeners[1]!.onValue(['firestore']);
    expect(onValue).toHaveBeenCalledWith(['firestore'], 'realtime');

    jest.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    unsubscribe();
    expect(stops[1]).toHaveBeenCalledTimes(1);
  });

  it('starts fallback hydration when the first snapshot is delayed', async () => {
    jest.useFakeTimers();
    const refresh = jest.fn().mockResolvedValue(['http']);
    const onValue = jest.fn();
    const unsubscribe = subscribeWithRealtimeRecovery({
      subscribe: () => jest.fn(),
      refresh,
      onValue,
      initialTimeoutMs: 8_000,
    });

    jest.advanceTimersByTime(7_999);
    expect(refresh).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    await Promise.resolve();
    await Promise.resolve();

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onValue).toHaveBeenCalledWith(['http'], 'fallback');
    unsubscribe();
  });
});
