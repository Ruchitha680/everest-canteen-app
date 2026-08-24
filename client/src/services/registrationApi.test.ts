import {
  checkRegistrationStatus,
  fetchResetEligibility,
  requestRegistrationSession,
  requestResendVerification,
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
