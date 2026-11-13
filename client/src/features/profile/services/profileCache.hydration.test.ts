import type { ProfileView } from '../types';

const mockGetItem = jest.fn();
const mockSetItem = jest.fn();
const mockRemoveItem = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: mockGetItem,
    setItem: mockSetItem,
    removeItem: mockRemoveItem,
  },
}));

describe('profileCache module hydration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  async function hydrate(): Promise<typeof import('./profileCache')> {
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('./profileCache') as typeof import('./profileCache');
    await new Promise((resolve) => setTimeout(resolve, 0));
    return mod;
  }

  it('hydrates a stored profile on module load', async () => {
    const profile: ProfileView = {
      role: 'user',
      uid: 'u-1',
      initial: 'D',
      displayName: 'Test',
      email: 'member@everest.engineering',
      phoneNumber: null,
    };
    mockGetItem.mockResolvedValue(
      JSON.stringify({ email: profile.email, profile }),
    );

    const mod = await hydrate();

    expect(mod.peekCachedProfile('member@everest.engineering')).toEqual(
      profile,
    );
  });

  it('ignores a stored entry without a valid display name', async () => {
    mockGetItem.mockResolvedValue(
      JSON.stringify({
        email: 'x@everest.engineering',
        profile: { role: 'user' },
      }),
    );

    const mod = await hydrate();

    expect(mod.peekCachedProfile('x@everest.engineering')).toBeNull();
  });

  it('drops corrupt stored JSON', async () => {
    mockGetItem.mockResolvedValue('{not-json');

    const mod = await hydrate();

    expect(mod.peekCachedProfile('x@everest.engineering')).toBeNull();
  });

  it('stays null when the storage read fails or returns nothing', async () => {
    mockGetItem.mockRejectedValue(new Error('storage down'));
    const mod = await hydrate();
    expect(mod.peekCachedProfile('x@everest.engineering')).toBeNull();

    mockGetItem.mockResolvedValue(null);
    const fresh = await hydrate();
    expect(fresh.peekCachedProfile('x@everest.engineering')).toBeNull();
  });
});
