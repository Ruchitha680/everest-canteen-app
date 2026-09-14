import {
  checkEmailAvailability,
  checkRegistrationStatus,
  fetchResetEligibility,
  requestRegistrationSession,
  requestResendVerification,
  saveUserProfile,
} from './registrationApi';

describe('requestResendVerification', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  function mockFetchOnce(status: number, body: unknown): jest.Mock {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('returns the rotated temp password on success', async () => {
    const fetchMock = mockFetchOnce(200, { tempPassword: 'abc-123' });

    const result = await requestResendVerification('alice@everest.engineering');

    expect(result).toEqual({ ok: true, tempPassword: 'abc-123' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/v1/auth/resend-verification',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it.each([[400], [500]] as const)(
    'reports a retryable failure on HTTP %i',
    async (status) => {
      mockFetchOnce(status, {});

      const result = await requestResendVerification(
        'alice@everest.engineering',
      );

      expect(result).toEqual({ ok: false, retryable: true });
    },
  );

  it('reports a distinct non-retryable outcome when the account is already registered', async () => {
    const fetchMock = mockFetchOnce(403, {
      error: { code: 'ALREADY_REGISTERED' },
    });

    const result = await requestResendVerification(
      'alice@everest.engineering',
    );

    expect(result).toEqual({
      ok: false,
      retryable: false,
      kind: 'alreadyRegistered',
    });
    expect(fetchMock).toHaveBeenCalled();
  });

  it('treats an unexpected 403 body as a generic retryable failure', async () => {
    mockFetchOnce(403, { error: { code: 'WHATEVER' } });

    const result = await requestResendVerification(
      'alice@everest.engineering',
    );

    expect(result).toEqual({ ok: false, retryable: true });
  });

  it('reports a retryable failure on a malformed success body', async () => {
    mockFetchOnce(200, { unexpected: true });

    const result = await requestResendVerification('alice@everest.engineering');

    expect(result).toEqual({ ok: false, retryable: true });
  });

  it('reports a retryable failure when the network throws', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    const result = await requestResendVerification('alice@everest.engineering');

    expect(result).toEqual({ ok: false, retryable: true });
  });
});

describe('requestRegistrationSession', () => {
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

  it('posts to the registration-session endpoint and returns the token', async () => {
    const fetchMock = mockFetchOnce(200, { token: 'tok-1' });

    const result = await requestRegistrationSession(
      'alice@everest.engineering',
    );

    expect(result).toEqual({ ok: true, token: 'tok-1' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/v1/auth/registration-session',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice@everest.engineering' }),
      },
    );
  });

  it.each([[404], [409]] as const)(
    'maps HTTP %i to an unrecoverable outcome',
    async (status) => {
      mockFetchOnce(status, {});

      const result = await requestRegistrationSession(
        'alice@everest.engineering',
      );

      expect(result).toEqual({ ok: false, kind: 'unrecoverable' });
    },
  );

  it('maps a 409 ALREADY_COMPLETED body to the alreadyCompleted outcome', async () => {
    mockFetchOnce(409, {
      error: { code: 'ALREADY_COMPLETED', message: 'already done' },
    });

    const result = await requestRegistrationSession(
      'alice@everest.engineering',
    );

    expect(result).toEqual({ ok: false, kind: 'alreadyCompleted' });
  });

  it.each([[400], [500]] as const)(
    'maps HTTP %i to a transient outcome',
    async (status) => {
      mockFetchOnce(status, {});

      const result = await requestRegistrationSession(
        'alice@everest.engineering',
      );

      expect(result).toEqual({ ok: false, kind: 'transient' });
    },
  );

  it('maps a malformed success body to a transient outcome', async () => {
    mockFetchOnce(200, { unexpected: true });

    const result = await requestRegistrationSession(
      'alice@everest.engineering',
    );

    expect(result).toEqual({ ok: false, kind: 'transient' });
  });

  it('maps a network failure to a transient outcome', async () => {
    mockFetchOnce(0, {}, true);

    const result = await requestRegistrationSession(
      'alice@everest.engineering',
    );

    expect(result).toEqual({ ok: false, kind: 'transient' });
  });
});

describe('checkRegistrationStatus', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  function mockFetchOnce(status: number, body: unknown): void {
    global.fetch = jest.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      json: async () => body,
    }) as unknown as typeof fetch;
  }

  it('queries the registration-status endpoint with the encoded email', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'registered' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      checkRegistrationStatus('bob@everest.engineering'),
    ).resolves.toBe('verified');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/v1/auth/registration-status?email=bob%40everest.engineering',
    );
  });

  it.each([
    ['unknown', 'unverified'],
    ['pending', 'unverified'],
    ['registered', 'verified'],
  ] as const)('maps server status %s to %s', async (serverStatus, mapped) => {
    mockFetchOnce(200, { status: serverStatus });

    await expect(
      checkRegistrationStatus('x@everest.engineering'),
    ).resolves.toBe(mapped);
  });

  it('reports an error for non-2xx or unreadable responses', async () => {
    mockFetchOnce(500, {});

    await expect(
      checkRegistrationStatus('x@everest.engineering'),
    ).resolves.toBe('error');
  });

  it('reports an error when the network throws', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(
      checkRegistrationStatus('x@everest.engineering'),
    ).resolves.toBe('error');
  });
});

describe('fetchResetEligibility', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  function mockFetchOnce(status: number, body: unknown): jest.Mock {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      json: async () => body,
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('queries the registration-status endpoint with the encoded email', async () => {
    const fetchMock = mockFetchOnce(200, { status: 'registered' });

    await expect(
      fetchResetEligibility('alice@everest.engineering'),
    ).resolves.toBe('registered');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/v1/auth/registration-status?email=alice%40everest.engineering',
    );
  });

  it.each([
    ['unknown', 'unknown'],
    ['pending', 'pending'],
    ['registered', 'registered'],
  ] as const)('maps server status %s to %s', async (serverStatus, mapped) => {
    mockFetchOnce(200, { status: serverStatus });

    await expect(fetchResetEligibility('x@everest.engineering')).resolves.toBe(
      mapped,
    );
  });

  it.each([[400], [500]] as const)(
    'maps HTTP %i to an error outcome',
    async (status) => {
      mockFetchOnce(status, {});

      await expect(
        fetchResetEligibility('x@everest.engineering'),
      ).resolves.toBe('error');
    },
  );

  it('maps a malformed success body to an error outcome', async () => {
    mockFetchOnce(200, { unexpected: true });

    await expect(fetchResetEligibility('x@everest.engineering')).resolves.toBe(
      'error',
    );
  });

  it('maps a network failure to an error outcome', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(fetchResetEligibility('x@everest.engineering')).resolves.toBe(
      'error',
    );
  });
});

describe('checkEmailAvailability', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeAll(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  type MockEntry = { status: number; body: unknown } | 'offline';

  function mockFetchSequence(entries: MockEntry[]): jest.Mock {
    let fn = jest.fn();
    for (const entry of entries) {
      if (entry === 'offline') {
        fn = fn.mockRejectedValueOnce(new Error('offline'));
      } else {
        fn = fn.mockResolvedValueOnce({
          ok: entry.status >= 200 && entry.status < 300,
          status: entry.status,
          json: async () => entry.body,
        });
      }
    }
    global.fetch = fn as unknown as typeof fetch;
    return fn;
  }

  it('blocks a profile that already exists in Firestore', async () => {
    const fn = mockFetchSequence([{ status: 200, body: { exists: true } }]);

    await expect(
      checkEmailAvailability('taken@everest.engineering'),
    ).resolves.toEqual({ status: 'alreadyRegistered' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(
      'https://api.test/api/v1/users/exists?email=taken%40everest.engineering',
    );
  });

  it('blocks a verified Auth account that has no Firestore profile yet', async () => {
    const fn = mockFetchSequence([
      { status: 200, body: { exists: false } },
      { status: 200, body: { status: 'registered' } },
    ]);

    await expect(
      checkEmailAvailability('verified@everest.engineering'),
    ).resolves.toEqual({ status: 'alreadyRegistered' });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith(
      expect.stringContaining('/api/v1/auth/registration-status?email='),
    );
  });

  it.each([
    ['pending', 'unverified' as const],
    ['unknown', 'unverified' as const],
  ] as const)(
    'allows a %s Auth account without a profile (mid-flow resume)',
    async (_status, _mapped) => {
      mockFetchSequence([
        { status: 200, body: { exists: false } },
        { status: 200, body: { status: _status } },
      ]);

      await expect(
        checkEmailAvailability('mid-flow@everest.engineering'),
      ).resolves.toEqual({ status: 'available' });
    },
  );

  it('falls back to the Auth status lookup when the profile check errors', async () => {
    mockFetchSequence([
      { status: 500, body: {} },
      { status: 200, body: { status: 'registered' } },
    ]);

    await expect(
      checkEmailAvailability('auth-only@everest.engineering'),
    ).resolves.toEqual({ status: 'alreadyRegistered' });
  });

  it('falls back to the Auth status lookup when the profile check is unreachable', async () => {
    mockFetchSequence([
      'offline',
      { status: 200, body: { status: 'pending' } },
    ]);

    await expect(
      checkEmailAvailability('maybe@everest.engineering'),
    ).resolves.toEqual({ status: 'available' });
  });

  it('allows a completely new email when both lookups succeed and find nothing', async () => {
    mockFetchSequence([
      { status: 200, body: { exists: false } },
      { status: 200, body: { status: 'unknown' } },
    ]);

    await expect(
      checkEmailAvailability('brandnew@everest.engineering'),
    ).resolves.toEqual({ status: 'available' });
  });

  it('allows registration when both endpoints are unreachable (fail-open)', async () => {
    mockFetchSequence(['offline', 'offline']);

    await expect(
      checkEmailAvailability('offline@everest.engineering'),
    ).resolves.toEqual({ status: 'available' });
  });

  it('allows registration when both endpoints error (fail-open)', async () => {
    mockFetchSequence([
      { status: 500, body: {} },
      { status: 500, body: {} },
    ]);

    await expect(
      checkEmailAvailability('errors@everest.engineering'),
    ).resolves.toEqual({ status: 'available' });
  });
});

describe('saveUserProfile', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  const input = {
    idToken: 'token-1',
    fullName: 'Alice',
    phoneNumber: '+919876543210',
  };

  function mockFetchOnce(status: number, body: unknown): void {
    global.fetch = jest.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    }) as unknown as typeof fetch;
  }

  it('reports success on a 201 response', async () => {
    mockFetchOnce(201, { user: {} });

    await expect(saveUserProfile(input)).resolves.toEqual({
      ok: true,
      retryable: false,
    });
  });

  it('flags a 409 EMAIL_ALREADY_REGISTERED as non-retryable duplicate', async () => {
    mockFetchOnce(409, {
      error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'taken' },
    });

    await expect(saveUserProfile(input)).resolves.toEqual({
      ok: false,
      retryable: false,
      alreadyRegistered: true,
    });
  });

  it('keeps other 409 responses generic', async () => {
    mockFetchOnce(409, { error: { code: 'VALIDATION', message: 'nope' } });

    await expect(saveUserProfile(input)).resolves.toEqual({
      ok: false,
      retryable: false,
    });
  });

  it('treats server errors as retryable failures', async () => {
    mockFetchOnce(500, {});

    await expect(saveUserProfile(input)).resolves.toEqual({
      ok: false,
      retryable: true,
    });
  });

  it('treats network failures as retryable failures', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(saveUserProfile(input)).resolves.toEqual({
      ok: false,
      retryable: true,
    });
  });
});
