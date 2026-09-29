jest.mock('firebase/auth', () => ({
  sendPasswordResetEmail: jest.fn(),
}));

jest.mock('../../../services/firebase', () => ({
  getFirebaseAuth: jest.fn(() => ({ mockAuthInstance: true })),
}));

jest.mock('../../../services/registrationApi', () => ({
  fetchResetEligibility: jest.fn(),
}));

import { sendPasswordResetEmail } from 'firebase/auth';
import { fetchResetEligibility } from '../../../services/registrationApi';
import { requestPasswordReset } from './passwordResetService';

const mockSendPasswordResetEmail = jest.mocked(sendPasswordResetEmail);
const mockFetchResetEligibility = jest.mocked(fetchResetEligibility);

const CONTINUE_URL =
  'https://everest-canteen-71e5a.web.app/screen/reset-password';

describe('requestPasswordReset', () => {
  const originalContinueUrl =
    process.env.EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL;

  beforeEach(() => {
    mockSendPasswordResetEmail.mockReset();
    mockFetchResetEligibility.mockReset();
    mockFetchResetEligibility.mockResolvedValue('registered');
    mockSendPasswordResetEmail.mockResolvedValue(undefined as never);
    process.env.EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL = CONTINUE_URL;
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL = originalContinueUrl;
  });

  it('sends a reset email with a hosted-page continue URL for registered accounts', async () => {
    await expect(
      requestPasswordReset('alice@everest.engineering'),
    ).resolves.toStrictEqual({ ok: true });

    expect(mockSendPasswordResetEmail).toHaveBeenCalledTimes(1);
    const [authInstance, email, settings] =
      mockSendPasswordResetEmail.mock.calls[0]!;
    expect(authInstance).toStrictEqual({ mockAuthInstance: true });
    expect(email).toBe('alice@everest.engineering');
    expect(settings).toStrictEqual({
      url: CONTINUE_URL,
      handleCodeInApp: false,
    });
  });

  it('fails transiently without sending when the continue URL is not configured', async () => {
    process.env.EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL = '';

    await expect(
      requestPasswordReset('alice@everest.engineering'),
    ).resolves.toStrictEqual({ ok: false, reason: 'transient' });

    expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it.each([['pending'], ['registered']] as const)(
    'treats %s eligibility as resettable',
    async (eligibility) => {
      mockFetchResetEligibility.mockResolvedValue(eligibility);

      await expect(
        requestPasswordReset('alice@everest.engineering'),
      ).resolves.toStrictEqual({ ok: true });
      expect(mockSendPasswordResetEmail).toHaveBeenCalledTimes(1);
    },
  );

  it('reports noAccount without contacting Firebase when eligibility is unknown', async () => {
    mockFetchResetEligibility.mockResolvedValue('unknown');

    await expect(
      requestPasswordReset('ghost@everest.engineering'),
    ).resolves.toStrictEqual({ ok: false, reason: 'noAccount' });
    expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('reports transient without contacting Firebase when eligibility lookup errors', async () => {
    mockFetchResetEligibility.mockResolvedValue('error');

    await expect(
      requestPasswordReset('alice@everest.engineering'),
    ).resolves.toStrictEqual({ ok: false, reason: 'transient' });
    expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('maps auth/user-not-found to a noAccount outcome', async () => {
    mockSendPasswordResetEmail.mockRejectedValue({
      code: 'auth/user-not-found',
    });

    await expect(
      requestPasswordReset('ghost@everest.engineering'),
    ).resolves.toStrictEqual({ ok: false, reason: 'noAccount' });
  });

  it('maps unexpected Firebase failures to a transient outcome', async () => {
    mockSendPasswordResetEmail.mockRejectedValue({
      code: 'auth/network-request-failed',
    });

    await expect(
      requestPasswordReset('alice@everest.engineering'),
    ).resolves.toStrictEqual({ ok: false, reason: 'transient' });
  });

  it('trims surrounding whitespace before validation and SDK calls', async () => {
    await expect(
      requestPasswordReset('  alice@everest.engineering  '),
    ).resolves.toStrictEqual({ ok: true });

    expect(mockFetchResetEligibility).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockSendPasswordResetEmail).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'alice@everest.engineering',
      expect.anything(),
    );
  });

  it('sends the reset email without any server-side invalidation call', async () => {
    await requestPasswordReset('alice@everest.engineering');

    expect(mockSendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });
});
