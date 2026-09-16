import {
  buildPlaceholderProfile,
  deleteAccount,
  deriveInitial,
  fetchProfileByEmail,
  resolveIdentityEmail,
  saveProfileEdits,
} from './profileService';

const mockGetAuthenticatedEmail = jest.fn((): string | null => null);
const mockGetAuthenticatedIdToken = jest.fn();
const mockPeekPendingRegistrationEmail = jest.fn((): string | null => null);
const mockApiGet = jest.fn();
const mockApiPatch = jest.fn();
const mockApiDelete = jest.fn();

jest.mock('../../../services/api/apiClient', () => ({
  apiGet: (...args: unknown[]) => mockApiGet(...args),
  apiPatch: (...args: unknown[]) => mockApiPatch(...args),
  apiDelete: (...args: unknown[]) => mockApiDelete(...args),
}));

const mockReadEnvString = jest.fn(
  (_key: string): string | undefined => undefined,
);

jest.mock('../../../utils/env', () => ({
  readEnvString: (key: string) => mockReadEnvString(key),
}));

jest.mock('../../auth/services/verifiedEmailSource', () => ({
  peekPendingRegistrationEmail: () => mockPeekPendingRegistrationEmail(),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getAuthenticatedEmail: () => mockGetAuthenticatedEmail(),
  getAuthenticatedIdToken: () => mockGetAuthenticatedIdToken(),
  getFirebaseFirestore: jest.fn(),
}));

describe('profileService', () => {
  beforeEach(() => {
    mockGetAuthenticatedEmail.mockReset();
    mockGetAuthenticatedEmail.mockReturnValue(null);
    mockGetAuthenticatedIdToken.mockReset();
    mockGetAuthenticatedIdToken.mockResolvedValue('token-1');
    mockPeekPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    mockApiGet.mockReset();
    mockApiPatch.mockReset();
    mockApiDelete.mockReset();
    mockReadEnvString.mockReset();
    mockReadEnvString.mockImplementation(() => undefined);
  });

  describe('resolveIdentityEmail', () => {
    it('prefers the authenticated Firebase email for users', () => {
      mockGetAuthenticatedEmail.mockReturnValue('Divya@Everest.Engineering');

      expect(resolveIdentityEmail('user')).toBe('divya@everest.engineering');
    });

    it('falls back to the pending registration email for users', () => {
      mockPeekPendingRegistrationEmail.mockReturnValue(
        'pending@everest.engineering',
      );

      expect(resolveIdentityEmail('user')).toBe('pending@everest.engineering');
    });

    it('returns null for users with no identity source', () => {
      expect(resolveIdentityEmail('user')).toBeNull();
    });

    it('never uses the dev fallback for chefs', () => {
      const original = process.env.EXPO_PUBLIC_CHEF_EMAIL;
      delete process.env.EXPO_PUBLIC_CHEF_EMAIL;
      mockReadEnvString.mockReturnValue('divya@everest.engineering');

      try {
        expect(resolveIdentityEmail('chef')).toBeNull();
      } finally {
        if (original !== undefined) {
          process.env.EXPO_PUBLIC_CHEF_EMAIL = original;
        }
      }
    });

    it('uses the configured chef identity for chefs', () => {
      const original = process.env.EXPO_PUBLIC_CHEF_EMAIL;
      process.env.EXPO_PUBLIC_CHEF_EMAIL = ' Chef@Everest.Engineering ';

      try {
        expect(resolveIdentityEmail('chef')).toBe('chef@everest.engineering');
      } finally {
        if (original === undefined) {
          delete process.env.EXPO_PUBLIC_CHEF_EMAIL;
        } else {
          process.env.EXPO_PUBLIC_CHEF_EMAIL = original;
        }
      }
    });

    it('returns null for chefs without configuration', () => {
      const original = process.env.EXPO_PUBLIC_CHEF_EMAIL;
      delete process.env.EXPO_PUBLIC_CHEF_EMAIL;

      try {
        expect(resolveIdentityEmail('chef')).toBeNull();
      } finally {
        if (original !== undefined) {
          process.env.EXPO_PUBLIC_CHEF_EMAIL = original;
        }
      }
    });
  });

  describe('deriveInitial', () => {
    it('uses the first letter of the display name uppercased', () => {
      expect(deriveInitial('divya', 'user')).toBe('D');
      expect(deriveInitial('Chef Ramesh', 'chef')).toBe('C');
    });

    it('skips leading non-letters and falls back to the role letter', () => {
      expect(deriveInitial('   ravi', 'user')).toBe('R');
      expect(deriveInitial('12345', 'user')).toBe('U');
      expect(deriveInitial('!!!', 'chef')).toBe('C');
    });
  });

  describe('fetchProfileByEmail', () => {
    it('calls the profile API with the lowercase email and maps the record', async () => {
      mockApiGet.mockResolvedValue({
        user: {
          uid: 'uid-1',
          fullName: 'Divya Swarupa',
          email: 'divya@everest.engineering',
          phoneNumber: '+911234567890',
        },
      });

      const view = await fetchProfileByEmail(
        ' Divya@Everest.Engineering ',
        'user',
      );

      expect(mockApiGet).toHaveBeenCalledWith(
        '/api/v1/users/profile?email=divya%40everest.engineering',
        { authToken: 'token-1' },
      );
      expect(view).toEqual({
        role: 'user',
        uid: 'uid-1',
        initial: 'D',
        displayName: 'Divya Swarupa',
        email: 'divya@everest.engineering',
        phoneNumber: '+911234567890',
      });
    });

    it('keeps requests relative so apiClient can prepend the base URL', async () => {
      mockApiGet.mockResolvedValue({
        user: {
          uid: 'u1',
          email: 'divya@everest.engineering',
          fullName: 'Divya Swarupa',
          phoneNumber: null,
        },
      });

      await fetchProfileByEmail('divya@everest.engineering', 'user');

      expect(mockApiGet).toHaveBeenCalledWith(
        '/api/v1/users/profile?email=divya%40everest.engineering',
        { authToken: 'token-1' },
      );
    });

    it('falls back to the email local-part when fullName is missing', async () => {
      mockApiGet.mockResolvedValue({
        user: { uid: 'u2', email: 'ravi.k@everest.engineering' },
      });

      const view = await fetchProfileByEmail(
        'ravi.k@everest.engineering',
        'user',
      );

      expect(view.displayName).toBe('ravi.k');
      expect(view.initial).toBe('R');
      expect(view.phoneNumber).toBeNull();
    });

    it('still builds a view when the API reports no account', async () => {
      mockApiGet.mockResolvedValue({ user: null });

      const view = await fetchProfileByEmail('a@b.co', 'user');

      expect(view.email).toBe('a@b.co');
      expect(view.displayName).toBe('a');
    });

    it('uses the chef label when nothing better exists for a chef', async () => {
      mockApiGet.mockResolvedValue({
        user: { uid: 'u3', email: 'x@y.co' },
      });

      const view = await fetchProfileByEmail('x@y.co', 'chef');

      expect(view.displayName).toBe('x');
      expect(view.initial).toBe('X');
      expect(view.role).toBe('chef');
    });

    it('rejects when the API call fails so callers can show an error state', async () => {
      mockApiGet.mockRejectedValue(new Error('offline'));

      await expect(fetchProfileByEmail('a@b.co', 'user')).rejects.toThrow(
        'offline',
      );
    });

    it('rejects immediately on an empty email without calling the API', async () => {
      await expect(fetchProfileByEmail('   ', 'user')).rejects.toThrow();

      expect(mockApiGet).not.toHaveBeenCalled();
    });

    it('deduplicates concurrent fetches for the same email and role', async () => {
      let resolveRequest!: (value: unknown) => void;
      const pending = new Promise((resolve) => {
        resolveRequest = resolve;
      });
      mockApiGet.mockReturnValue(pending);

      const first = fetchProfileByEmail('divya@everest.engineering', 'user');
      const second = fetchProfileByEmail('divya@everest.engineering', 'user');

      await Promise.resolve();
      await Promise.resolve();
      expect(mockApiGet).toHaveBeenCalledTimes(1);
      resolveRequest({ user: null });
      const [a, b] = await Promise.all([first, second]);
      expect(a).toEqual(b);
    });
  });

  describe('saveProfileEdits', () => {
    it('patches the profile endpoint with trimmed fields and the auth token', async () => {
      mockApiGet.mockResolvedValue({ user: null });
      mockApiGet.mockClear();
      mockApiGet.mockImplementation(async () => ({}));

      await saveProfileEdits({
        uid: ' uid-9 ',
        fullName: '  Divya Swarupa  ',
        phoneNumber: ' +911234567890 ',
      });

      expect(mockApiPatch).toHaveBeenCalledWith(
        '/api/v1/users/profile',
        {
          fullName: 'Divya Swarupa',
          phoneNumber: '1234567890',
        },
        { authToken: 'token-1' },
      );
    });

    it('does not send email or a spoofable uid in the PATCH payload', async () => {
      mockApiPatch.mockResolvedValue(undefined);

      await saveProfileEdits({
        uid: 'u1',
        fullName: 'Test User',
        phoneNumber: '9876543210',
      });

      const payload = mockApiPatch.mock.calls[0]?.[1] as Record<
        string,
        unknown
      >;
      expect(payload.email).toBeUndefined();
      expect(payload.uid).toBeUndefined();
    });
  });

  describe('native URL safety (regression: base-url doubling on Android)', () => {
    const BASE_URL = 'https://api-o6bdwpcrxq-uc.a.run.app';

    it('fetchProfileByEmail passes a relative path that never contains the base URL', async () => {
      mockApiGet.mockResolvedValue({ user: null });

      await fetchProfileByEmail('test@everest.engineering', 'user');

      const path = mockApiGet.mock.calls[0][0] as string;
      expect(path).toMatch(/^\/api\//);
      expect(path).not.toContain(BASE_URL);
    });

    it('saveProfileEdits passes a relative path that never contains the base URL', async () => {
      mockApiPatch.mockResolvedValue(undefined);

      await saveProfileEdits({
        uid: 'u1',
        fullName: 'Test',
        phoneNumber: '9876543210',
      });

      const path = mockApiPatch.mock.calls[0][0] as string;
      expect(path).toMatch(/^\/api\//);
      expect(path).not.toContain(BASE_URL);
    });

    it('deleteAccount passes a relative path that never contains the base URL', async () => {
      mockApiDelete.mockResolvedValue(undefined);

      await deleteAccount('mock-token');

      const path = mockApiDelete.mock.calls[0][0] as string;
      expect(path).toMatch(/^\/api\//);
      expect(path).not.toContain(BASE_URL);
    });
  });

  describe('buildPlaceholderProfile', () => {
    it('degrades users to role label with no email or phone', () => {
      expect(buildPlaceholderProfile('user')).toStrictEqual({
        role: 'user',
        initial: 'U',
        displayName: 'User',
        email: null,
        phoneNumber: null,
      });
    });

    it('uses the chef label for chefs', () => {
      const view = buildPlaceholderProfile('chef');
      expect(view.displayName).toBe('Chef');
      expect(view.initial).toBe('C');
    });
  });
});
