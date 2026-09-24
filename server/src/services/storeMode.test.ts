import {
  isImplicitInMemory,
  resetInMemoryWarningsForTests,
  resolveStoreMode,
  warnInMemory,
  warnInMemoryOnce,
} from './storeMode';

describe('storeMode.resolveStoreMode', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    delete process.env.MENU_STORE;
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.GCLOUD_PROJECT;
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('prefers an explicit inmemory override even with firebase env present', () => {
    process.env.MENU_STORE = 'inmemory';
    process.env.FIREBASE_PROJECT_ID = 'canteen';
    expect(resolveStoreMode()).toBe('inmemory');
  });

  it('honours an explicit firestore override', () => {
    process.env.MENU_STORE = 'firestore';
    expect(resolveStoreMode()).toBe('firestore');
  });

  it.each([
    ['FIREBASE_SERVICE_ACCOUNT', '{"project_id":"canteen"}'],
    ['FIREBASE_PROJECT_ID', 'canteen'],
    ['GOOGLE_CLOUD_PROJECT', 'canteen'],
    ['GCLOUD_PROJECT', 'canteen'],
  ])('resolves firestore when %s is configured', (variable, value) => {
    process.env[variable] = value;
    expect(resolveStoreMode()).toBe('firestore');
  });

  it('falls back to inmemory with no firebase env at all', () => {
    expect(resolveStoreMode()).toBe('inmemory');
  });
});

describe('storeMode.isImplicitInMemory', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    delete process.env.MENU_STORE;
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.GCLOUD_PROJECT;
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('is true for env-detected in-memory without an explicit opt-in', () => {
    expect(isImplicitInMemory()).toBe(true);
  });

  it('is false when the in-memory store was chosen explicitly', () => {
    process.env.MENU_STORE = 'inmemory';
    expect(isImplicitInMemory()).toBe(false);
  });

  it('is false when firestore is configured', () => {
    process.env.MENU_STORE = 'firestore';
    expect(isImplicitInMemory()).toBe(false);
  });
});

describe('storeMode warning helpers', () => {
  afterEach(() => {
    resetInMemoryWarningsForTests();
  });

  it('warns with the scope name on every write', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);

    warnInMemory('menuService');

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('[menuService] MENU_STORE=inmemory'),
    );
    warn.mockRestore();
  });

  it('is idempotent for repeated scopes and safe after a reset', () => {
    expect(() => {
      warnInMemoryOnce('menuService');
      warnInMemoryOnce('menuService');
      resetInMemoryWarningsForTests();
      warnInMemoryOnce('menuService');
    }).not.toThrow();
  });
});
