const mockAsyncStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: mockAsyncStorage,
}));

const DISPLAY_NAME_STORAGE_KEY = 'profile.display-name.v1';

describe('profileDisplayCache module hydration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  async function hydrate(): Promise<typeof import('./profileDisplayCache')> {
    jest.resetModules();
    const mod =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./profileDisplayCache') as typeof import('./profileDisplayCache');
    await new Promise((resolve) => setTimeout(resolve, 0));
    return mod;
  }

  it('hydrates a real name and notifies subscribers already listening', async () => {
    mockAsyncStorage.getItem.mockResolvedValue('Hydrated Name');

    jest.resetModules();
    const mod =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./profileDisplayCache') as typeof import('./profileDisplayCache');
    const listener = jest.fn();
    mod.subscribeProfileDisplay(listener);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mod.peekCachedDisplayName()).toBe('Hydrated Name');
    expect(listener).toHaveBeenCalledWith('Hydrated Name');
  });

  it('drops and cleans a raw value that is not a real name', async () => {
    mockAsyncStorage.getItem.mockResolvedValue('');
    mockAsyncStorage.removeItem.mockRejectedValue(new Error('disk full'));

    const mod = await hydrate();

    expect(mod.peekCachedDisplayName()).toBeNull();
    expect(mockAsyncStorage.removeItem).toHaveBeenCalledWith(
      DISPLAY_NAME_STORAGE_KEY,
    );
  });

  it('ignores a stored placeholder on module load', async () => {
    mockAsyncStorage.getItem.mockResolvedValue('Chef');

    const mod = await hydrate();

    expect(mod.peekCachedDisplayName()).toBeNull();
    expect(mockAsyncStorage.removeItem).not.toHaveBeenCalled();
  });

  it('stays null when the hydration read fails', async () => {
    mockAsyncStorage.getItem.mockRejectedValue(new Error('storage down'));

    const mod = await hydrate();

    expect(mod.peekCachedDisplayName()).toBeNull();
  });
});
