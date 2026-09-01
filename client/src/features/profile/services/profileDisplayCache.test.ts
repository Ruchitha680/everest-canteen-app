import {
  peekCachedDisplayName,
  setCachedDisplayName,
  subscribeProfileDisplay,
} from './profileDisplayCache';

describe('profileDisplayCache', () => {
  it('starts empty and exposes the latest name synchronously', () => {
    expect(peekCachedDisplayName()).toBeNull();

    setCachedDisplayName('Divya Swarupa');
    expect(peekCachedDisplayName()).toBe('Divya Swarupa');

    setCachedDisplayName(null);
  });

  it('notifies subscribers on every change and supports unsubscribing', () => {
    const seen: Array<string | null> = [];
    const unsubscribe = subscribeProfileDisplay((name) => seen.push(name));

    setCachedDisplayName('Divya Swarupa');
    unsubscribe();
    setCachedDisplayName('Deepika');

    expect(seen).toEqual(['Deepika'.length > 0 ? 'Divya Swarupa' : null]);
    setCachedDisplayName(null);
  });
});
