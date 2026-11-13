import AsyncStorage from '@react-native-async-storage/async-storage';

import { peekCachedProfile, setCachedProfile } from './profileCache';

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

describe('profileCache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
  });

  it('returns the cached profile only for the matching email', () => {
    const profile = {
      role: 'user' as const,
      uid: 'u-1',
      initial: 'D',
      displayName: 'Test',
      email: 'member@everest.engineering',
      phoneNumber: null,
    };
    setCachedProfile('member@everest.engineering', profile);

    expect(peekCachedProfile('member@everest.engineering')).toStrictEqual(
      profile,
    );
    expect(peekCachedProfile('other@everest.engineering')).toBeNull();
  });

  it('persists the profile so a page refresh paints it instantly', () => {
    const profile = {
      role: 'user' as const,
      initial: 'D',
      displayName: 'Test',
      email: 'member@everest.engineering',
      phoneNumber: null,
    };
    setCachedProfile('member@everest.engineering', profile);

    expect(mockSetItem).toHaveBeenCalledWith(
      'profile.view.v1',
      JSON.stringify({ email: 'member@everest.engineering', profile }),
    );
  });

  it('keeps the in-memory entry when persistence fails', () => {
    const profile = {
      role: 'user' as const,
      initial: 'D',
      displayName: 'Test',
      email: 'member@everest.engineering',
      phoneNumber: null,
    };
    mockSetItem.mockRejectedValue(new Error('disk full'));

    setCachedProfile('member@everest.engineering', profile);

    expect(peekCachedProfile('member@everest.engineering')).toStrictEqual(
      profile,
    );
  });
});
