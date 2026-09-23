import { requestPasswordLogin, requestPasswordSet } from './authApi';

describe('authApi', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  function mockFetchOnce(
    status: number,
    body: unknown,
    reject = false,
  ): jest.Mock {
    const fetchMock = reject
      ? jest.fn().mockRejectedValue(new Error('offline'))
      : jest.fn().mockResolvedValue({
          ok: status >= 200 && status < 300,
          status,
          json: async () => body,
        });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  describe('requestPasswordLogin', () => {
    it('posts the encrypted password and returns the custom token', async () => {
      const fetchMock = mockFetchOnce(200, { token: 'custom-token-1' });

      const result = await requestPasswordLogin(
        'alice@everest.engineering',
        'enc:abcdef',
      );

      expect(result).toEqual({ ok: true, token: 'custom-token-1' });
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.test/api/v1/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'alice@everest.engineering',
            password: 'enc:abcdef',
          }),
        },
      );
    });

    it.each([
      [401, 'INVALID_CREDENTIALS', 'invalidCredentials'],
      [400, 'INVALID_ENCRYPTED_PASSWORD', 'invalidCredentials'],
      [403, 'ACCOUNT_DISABLED', 'userDisabled'],
      [429, 'RATE_LIMITED', 'rateLimited'],
      [500, 'INTERNAL', 'unexpectedResponse'],
    ] as const)(
      'maps HTTP %i with %s to %s',
      async (status, code, expected) => {
        mockFetchOnce(status, { error: { code } });

        const result = await requestPasswordLogin(
          'alice@everest.engineering',
          'enc:abcdef',
        );

        expect(result).toMatchObject({ ok: false, error: expected });
        if (status >= 500) {
          expect(result).toMatchObject({ retryable: true });
        }
      },
    );

    it('maps an unexpected status with no error code defensively', async () => {
      mockFetchOnce(418, {});

      const result = await requestPasswordLogin(
        'alice@everest.engineering',
        'enc:abcdef',
      );

      expect(result).toEqual({
        ok: false,
        error: 'unexpectedResponse',
        retryable: false,
      });
    });

    it('treats a missing token in a 200 body as an unexpected response', async () => {
      mockFetchOnce(200, {});

      const result = await requestPasswordLogin(
        'alice@everest.engineering',
        'enc:abcdef',
      );

      expect(result).toEqual({
        ok: false,
        error: 'unexpectedResponse',
        retryable: false,
      });
    });

    it('maps network failures to a retryable networkError', async () => {
      mockFetchOnce(500, {}, true);

      const result = await requestPasswordLogin(
        'alice@everest.engineering',
        'enc:abcdef',
      );

      expect(result).toEqual({
        ok: false,
        error: 'networkError',
        retryable: true,
      });
    });
  });

  describe('requestPasswordSet', () => {
    it('sends the encrypted password with the ID token bearer header', async () => {
      const fetchMock = mockFetchOnce(200, { ok: true });

      const result = await requestPasswordSet('id-token-1', 'enc:abcdef');

      expect(result).toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.test/api/v1/auth/password',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer id-token-1',
          },
          body: JSON.stringify({ password: 'enc:abcdef' }),
        },
      );
    });

    it.each([
      [400, 'WEAK_PASSWORD', 'weakPassword'],
      [400, 'INVALID_ENCRYPTED_PASSWORD', 'invalidEncryptedPassword'],
      [401, 'UNAUTHORIZED', 'unauthorized'],
      [429, 'RATE_LIMITED', 'rateLimited'],
      [500, 'INTERNAL', 'unexpectedResponse'],
    ] as const)(
      'maps HTTP %i with %s to %s',
      async (status, code, expected) => {
        mockFetchOnce(status, { error: { code } });

        const result = await requestPasswordSet('id-token-1', 'enc:abcdef');

        expect(result).toMatchObject({ ok: false, error: expected });
      },
    );

    it('maps network failures to a retryable networkError', async () => {
      mockFetchOnce(500, {}, true);

      const result = await requestPasswordSet('id-token-1', 'enc:abcdef');

      expect(result).toEqual({
        ok: false,
        error: 'networkError',
        retryable: true,
      });
    });
  });
});
