import { requestResendVerification } from './registrationApi';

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
