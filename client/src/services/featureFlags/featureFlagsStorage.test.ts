import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  FEATURE_FLAGS_STORAGE_KEY,
  loadFeatureFlags,
  saveFeatureFlags,
} from './featureFlagsStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;

describe('featureFlagsStorage', () => {
  beforeEach(() => {
    mockGetItem.mockReset();
    mockSetItem.mockReset();
  });

  it('returns null when nothing is cached', async () => {
    mockGetItem.mockResolvedValue(null);

    await expect(loadFeatureFlags()).resolves.toBeNull();
  });

  it('round-trips the cached flags', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify({ refundFeature: true }));

    await expect(loadFeatureFlags()).resolves.toEqual({
      refundFeature: true,
    });
  });

  it('persists flags under the versioned key', async () => {
    await saveFeatureFlags({ refundFeature: true });

    expect(mockSetItem).toHaveBeenCalledWith(
      FEATURE_FLAGS_STORAGE_KEY,
      JSON.stringify({ refundFeature: true }),
    );
  });

  it('treats a non-boolean value as disabled rather than trusting it', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify({ refundFeature: 'true' }));

    await expect(loadFeatureFlags()).resolves.toEqual({
      refundFeature: false,
    });
  });

  it('returns null for malformed cached JSON', async () => {
    mockGetItem.mockResolvedValue('not json');

    await expect(loadFeatureFlags()).resolves.toBeNull();
  });

  it('returns null when a non-object is cached', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify(['refundFeature']));

    await expect(loadFeatureFlags()).resolves.toBeNull();
  });

  it('never throws when the write fails', async () => {
    mockSetItem.mockRejectedValue(new Error('quota'));

    await expect(
      saveFeatureFlags({ refundFeature: true }),
    ).resolves.toBeUndefined();
  });
});
