const mockGetStorage = jest.fn();
const fakeStorage = { bucket: jest.fn() };

jest.mock('firebase-admin/storage', () => ({
  getStorage: (...args: unknown[]) => mockGetStorage(...args),
}));

jest.mock('firebase-admin/app', () => ({
  cert: jest.fn((value) => value),
  getApps: jest.fn(() => [{ name: 'admin' }]),
  initializeApp: jest.fn(),
}));

import {
  getCanteenStorage,
  getMenuImageBucket,
  MenuImageStorageNotConfiguredError,
} from './firebase';

describe('getCanteenStorage', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    mockGetStorage.mockClear();
    mockGetStorage.mockReturnValue(fakeStorage);
    fakeStorage.bucket.mockClear();
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('caches the storage handle across calls', () => {
    delete process.env.FIREBASE_STORAGE_BUCKET;

    const first = getCanteenStorage();
    const second = getCanteenStorage();

    expect(mockGetStorage).toHaveBeenCalledTimes(1);
    expect(first).toBe(second);
  });
});

describe('getMenuImageBucket', () => {
  const ORIGINAL_ENV = { ...process.env };

  function clearBucketConfig(): void {
    delete process.env.FIREBASE_STORAGE_BUCKET;
    delete process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET;
  }

  beforeEach(() => {
    fakeStorage.bucket.mockClear();
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('uses the configured bucket when FIREBASE_STORAGE_BUCKET is set', () => {
    clearBucketConfig();
    process.env.FIREBASE_STORAGE_BUCKET = 'canteen-uploads';
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET = 'stale-bucket';

    getMenuImageBucket();

    expect(fakeStorage.bucket).toHaveBeenCalledWith('canteen-uploads');
  });

  it("falls back to the client's bucket so both sides agree", () => {
    clearBucketConfig();
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET =
      'everest-canteen-71e5a.firebasestorage.app';

    getMenuImageBucket();

    expect(fakeStorage.bucket).toHaveBeenCalledWith(
      'everest-canteen-71e5a.firebasestorage.app',
    );
  });

  it('ignores a blank name so the other source is used', () => {
    process.env.FIREBASE_STORAGE_BUCKET = '   ';
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET = 'canteen-uploads';

    getMenuImageBucket();

    expect(fakeStorage.bucket).toHaveBeenCalledWith('canteen-uploads');
  });

  it('reports a configuration gap rather than asking for a nameless bucket', () => {
    clearBucketConfig();

    expect(() => getMenuImageBucket()).toThrow(
      MenuImageStorageNotConfiguredError,
    );
    expect(fakeStorage.bucket).not.toHaveBeenCalled();
  });

  it('never guesses a bucket name from the project id', () => {
    clearBucketConfig();
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
      project_id: 'everest-canteen-71e5a',
    });

    // `<projectId>.appspot.com` and `<projectId>.firebasestorage.app` are both
    // plausible defaults and only one is real, so an unnamed bucket has to
    // fail here rather than at Google's API with a 404.
    expect(() => getMenuImageBucket()).toThrow(
      MenuImageStorageNotConfiguredError,
    );
  });
});
