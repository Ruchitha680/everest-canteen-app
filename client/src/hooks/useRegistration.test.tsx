import { act } from 'react';
import renderer from 'react-test-renderer';
import { requestResendVerification } from '../services/registrationApi';
import {
  createAccountAndSendVerification,
  resendVerificationEmail,
} from '../services/authService';
import type { SendVerificationResult } from '../services/serviceResults';
import { rememberPendingRegistrationEmail } from '../features/auth/services/verifiedEmailSource';
import { useRegistration } from './useRegistration';

jest.mock('../services/registrationApi', () => ({
  requestResendVerification: jest.fn(),
}));

jest.mock('../services/authService', () => ({
  createAccountAndSendVerification: jest.fn(),
  resendVerificationEmail: jest.fn(),
}));

jest.mock('../features/auth/services/verifiedEmailSource', () => ({
  rememberPendingRegistrationEmail: jest.fn(),
}));

const mockRememberPendingEmail = jest.mocked(rememberPendingRegistrationEmail);

const mockRequestResend = jest.mocked(requestResendVerification);
const mockResend = jest.mocked(resendVerificationEmail);
const mockSendVerification = jest.mocked(createAccountAndSendVerification);

let latest: ReturnType<typeof useRegistration>;

function HookProbe(): null {
  latest = useRegistration();
  return null;
}

async function renderHook(): Promise<void> {
  await act(async () => {
    renderer.create(<HookProbe />);
  });
}

describe('useRegistration', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeAll(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    mockRequestResend.mockReset();
    mockResend.mockReset();
    mockSendVerification.mockReset();
    mockRememberPendingEmail.mockReset();
  });

  it('walks idle → sending → sent on the happy path without a status pre-check', async () => {
    await renderHook();
    expect(latest.submitState).toBe('idle');

    act(() => {
      latest.onEmailChange('alice@everest.engineering');
    });

    const sendCall = deferred<SendVerificationResult>();
    mockSendVerification.mockReturnValueOnce(sendCall.promise);

    let submitted!: Promise<void>;
    await act(async () => {
      submitted = latest.submit();
    });
    expect(latest.submitState).toBe('sending');

    sendCall.resolve({ kind: 'sent' });
    await act(async () => {
      await submitted;
    });
    expect(latest.submitState).toBe('sent');

    expect(mockSendVerification).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockRequestResend).not.toHaveBeenCalled();
    expect(mockRememberPendingEmail).toHaveBeenCalledTimes(1);
    expect(mockRememberPendingEmail).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('never arms the wait-state when sending fails or stays idle', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('fresh@everest.engineering');
    });
    mockSendVerification.mockResolvedValue({ kind: 'networkError' });

    await act(async () => {
      await latest.submit();
    });
    expect(latest.submitState).toBe('idle');
    expect(mockRememberPendingEmail).not.toHaveBeenCalled();

    act(() => {
      latest.onEmailChange('bad-email');
    });
    await act(async () => {
      await latest.submit();
    });
    expect(mockRememberPendingEmail).not.toHaveBeenCalled();
  });

  it('allows sending the verification link many times', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('alice@everest.engineering');
    });
    mockSendVerification.mockResolvedValue({ kind: 'sent' });

    await act(async () => {
      await latest.submit();
    });
    expect(latest.submitState).toBe('sent');
    expect(mockSendVerification).toHaveBeenCalledTimes(1);

    await act(async () => {
      await latest.submit();
    });
    expect(latest.submitState).toBe('sent');
    expect(mockSendVerification).toHaveBeenCalledTimes(2);
  });

  it('resends a real Firebase verification email for existing accounts', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('existing@everest.engineering');
    });
    mockSendVerification.mockResolvedValue({ kind: 'emailAlreadyInUse' });
    mockRequestResend.mockResolvedValue({
      ok: true,
      tempPassword: 'temp-pass-123',
    });
    mockResend.mockResolvedValue({ kind: 'sent' });

    await act(async () => {
      await latest.submit();
    });

    expect(latest.submitState).toBe('sent');
    expect(mockRequestResend).toHaveBeenCalledWith(
      'existing@everest.engineering',
    );
    expect(mockResend).toHaveBeenCalledWith(
      'existing@everest.engineering',
      'temp-pass-123',
    );
    expect(mockRememberPendingEmail).toHaveBeenCalledWith(
      'existing@everest.engineering',
    );

    await act(async () => {
      await latest.submit();
    });
    expect(latest.submitState).toBe('sent');
    expect(mockRequestResend).toHaveBeenCalledTimes(2);
  });

  it('returns to idle so sending can be retried when the resend flow fails', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('verified@everest.engineering');
    });
    mockSendVerification.mockResolvedValue({ kind: 'emailAlreadyInUse' });
    mockRequestResend.mockResolvedValue({ ok: false, retryable: true });

    await act(async () => {
      await latest.submit();
    });

    expect(latest.submitState).toBe('idle');
    expect(latest.flowError).toBeNull();

    await act(async () => {
      await latest.submit();
    });
    expect(latest.submitState).toBe('idle');
  });

  it('returns to idle so sending can be retried when the sign-in resend itself fails', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('existing@everest.engineering');
    });
    mockSendVerification.mockResolvedValue({ kind: 'emailAlreadyInUse' });
    mockRequestResend.mockResolvedValue({
      ok: true,
      tempPassword: 'temp-pass-123',
    });
    mockResend.mockResolvedValue({ kind: 'unknownError' });

    await act(async () => {
      await latest.submit();
    });

    expect(latest.submitState).toBe('idle');
    expect(latest.flowError).toBeNull();
  });

  it('executes exactly one flow when submit is double-fired while busy', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('slow@everest.engineering');
    });
    let resolveSend!: (value: SendVerificationResult) => void;
    mockSendVerification.mockReturnValue(
      new Promise<SendVerificationResult>((resolve) => {
        resolveSend = resolve;
      }),
    );

    let first!: Promise<void>;
    let second!: Promise<void>;
    await act(async () => {
      first = latest.submit();
      second = latest.submit();
    });
    resolveSend({ kind: 'sent' });
    await act(async () => {
      await Promise.all([first, second]);
    });

    expect(mockSendVerification).toHaveBeenCalledTimes(1);
    expect(latest.submitState).toBe('sent');
  });

  it.each([
    ['', 'errorRequired'],
    ['   ', 'errorRequired'],
    ['abc@@x', 'errorInvalidFormat'],
    ['bob@gmail.com', 'errorWrongDomain'],
  ] as const)(
    'rejects %j with %s and never touches the services',
    async (rawInput, expectedKey) => {
      await renderHook();
      act(() => {
        latest.onEmailChange(rawInput);
      });

      await act(async () => {
        await latest.submit();
      });

      expect(latest.validationErrorKey).toBe(expectedKey);
      expect(latest.submitState).toBe('idle');
      expect(mockRequestResend).not.toHaveBeenCalled();
      expect(mockSendVerification).not.toHaveBeenCalled();
    },
  );

  it.each([
    [{ kind: 'networkError' } as SendVerificationResult],
    [{ kind: 'rateLimited' } as SendVerificationResult],
    [{ kind: 'unknownError' } as SendVerificationResult],
  ])(
    'returns %p to idle so the user can retry without a failure message',
    async (sendResult) => {
      await renderHook();
      act(() => {
        latest.onEmailChange('fresh@everest.engineering');
      });
      mockSendVerification.mockResolvedValue(sendResult);

      await act(async () => {
        await latest.submit();
      });

      expect(latest.submitState).toBe('idle');
      expect(latest.flowError).toBeNull();

      await act(async () => {
        await latest.submit();
      });
      expect(mockSendVerification).toHaveBeenCalledTimes(2);
      expect(latest.submitState).not.toBe('sent');
    },
  );
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}
