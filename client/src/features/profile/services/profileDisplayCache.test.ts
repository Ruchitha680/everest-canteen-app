import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  peekCachedDisplayName,
  setCachedDisplayName,
  subscribeProfileDisplay,
} from './profileDisplayCache';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(() => Promise.resolve(null)),
    setItem: jest.fn(() => Promise.resolve()),
    removeItem: jest.fn(() => Promise.resolve()),
  },
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;
const mockRemoveItem = AsyncStorage.removeItem as jest.Mock;

describe('profileDisplayCache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
  });

  it('exposes the latest name synchronously', () => {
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

    expect(seen).toEqual(['Divya Swarupa']);
    setCachedDisplayName(null);
  });

  it('persists the name so a page refresh paints it instantly', async () => {
    setCachedDisplayName('Divya Swarupa');
    expect(mockSetItem).toHaveBeenCalledWith(
      'profile.display-name.v1',
      'Divya Swarupa',
    );
    setCachedDisplayName(null);
  });

  it('clears the stored name when the display name is reset', async () => {
    setCachedDisplayName('Divya Swarupa');
    setCachedDisplayName(null);

    expect(mockRemoveItem).toHaveBeenCalledWith('profile.display-name.v1');
  });

  it('treats a role placeholder as no name (never shown or persisted)', () => {
    setCachedDisplayName('User');
    expect(peekCachedDisplayName()).toBeNull();
    expect(mockSetItem).not.toHaveBeenCalled();
    expect(mockRemoveItem).toHaveBeenCalledWith('profile.display-name.v1');
  });

  it('keeps the in-memory name when persistence fails', () => {
    mockSetItem.mockRejectedValue(new Error('disk full'));

    setCachedDisplayName('Divya Swarupa');

    expect(peekCachedDisplayName()).toBe('Divya Swarupa');
    setCachedDisplayName(null);
  });

  it('tolerates a failing removal of a reset name', () => {
    setCachedDisplayName('Divya Swarupa');
    mockRemoveItem.mockRejectedValue(new Error('disk full'));

    setCachedDisplayName(null);

    expect(peekCachedDisplayName()).toBeNull();
  });
});
