import { act } from 'react';
import renderer from 'react-test-renderer';
import { sendRegistrationLink } from '../services/authService';
import type { SendVerificationResult } from '../services/serviceResults';
import { checkEmailAvailability } from '../services/registrationApi';
import { rememberPendingRegistrationEmail } from '../features/auth/services/verifiedEmailSource';
import { useRegistration } from './useRegistration';

jest.mock('../services/authService', () => ({
  sendRegistrationLink: jest.fn(),
}));

jest.mock('../services/registrationApi', () => ({
  checkEmailAvailability: jest.fn(),
}));

jest.mock('../features/auth/services/verifiedEmailSource', () => ({
  rememberPendingRegistrationEmail: jest.fn(),
}));

const mockRememberPendingEmail = jest.mocked(rememberPendingRegistrationEmail);

const mockSendLink = jest.mocked(sendRegistrationLink);
const mockCheckEmailAvailability = jest.mocked(checkEmailAvailability);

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
    mockSendLink.mockReset();
    mockRememberPendingEmail.mockReset();
    mockCheckEmailAvailability.mockReset();
    mockCheckEmailAvailability.mockResolvedValue({ status: 'available' });
  });

  it('walks idle → sending → sent on the happy path without a status pre-check', async () => {
    await renderHook();
    expect(latest.submitState).toBe('idle');

    act(() => {
      latest.onEmailChange('alice@everest.engineering');
    });

    const sendCall = deferred<SendVerificationResult>();
    mockSendLink.mockReturnValueOnce(sendCall.promise);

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

    expect(mockSendLink).toHaveBeenCalledWith('alice@everest.engineering');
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
    mockSendLink.mockResolvedValue({ kind: 'networkError' });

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
    mockSendLink.mockResolvedValue({ kind: 'sent' });

    await act(async () => {
      await latest.submit();
    });
    expect(latest.submitState).toBe('sent');
    expect(mockSendLink).toHaveBeenCalledTimes(1);

    await act(async () => {
      await latest.submit();
    });
    expect(latest.submitState).toBe('sent');
    expect(mockSendLink).toHaveBeenCalledTimes(2);
  });

  it('executes exactly one flow when submit is double-fired while busy', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('slow@everest.engineering');
    });
    let resolveSend!: (value: SendVerificationResult) => void;
    mockSendLink.mockReturnValue(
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

    expect(mockSendLink).toHaveBeenCalledTimes(1);
    expect(latest.submitState).toBe('sent');
  });

  it.each([
    ['', 'errorRequired'],
    ['   ', 'errorRequired'],
    ['abc@@x', 'errorInvalidFormat'],
    ['bob@gmail.com', 'errorWrongDomain'],
    ['alice@Everest.engineering', 'errorDomainCase'],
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
      expect(mockSendLink).not.toHaveBeenCalled();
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
      mockSendLink.mockResolvedValue(sendResult);

      await act(async () => {
        await latest.submit();
      });

      expect(latest.submitState).toBe('idle');
      expect(latest.flowError).toBeNull();

      await act(async () => {
        await latest.submit();
      });
      expect(mockSendLink).toHaveBeenCalledTimes(2);
      expect(latest.submitState).not.toBe('sent');
    },
  );

  it('blocks the send when the email already owns a registered account', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('taken@everest.engineering');
    });
    mockCheckEmailAvailability.mockResolvedValue({
      status: 'alreadyRegistered',
    });

    await act(async () => {
      await latest.submit();
    });

    expect(mockCheckEmailAvailability).toHaveBeenCalledWith(
      'taken@everest.engineering',
    );
    expect(mockSendLink).not.toHaveBeenCalled();
    expect(mockRememberPendingEmail).not.toHaveBeenCalled();
    expect(latest.submitState).toBe('idle');
    expect(latest.validationErrorKey).toBe('errorEmailAlreadyRegistered');
  });

  it('normalizes the email casing before the availability check', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('Taken@everest.engineering');
    });
    mockCheckEmailAvailability.mockResolvedValue({
      status: 'alreadyRegistered',
    });

    await act(async () => {
      await latest.submit();
    });

    expect(mockCheckEmailAvailability).toHaveBeenCalledWith(
      'taken@everest.engineering',
    );
  });

  it('proceeds with the send when the email is completely new', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('fresh@everest.engineering');
    });
    mockSendLink.mockResolvedValue({ kind: 'sent' });

    await act(async () => {
      await latest.submit();
    });

    expect(mockSendLink).toHaveBeenCalledWith('fresh@everest.engineering');
    expect(latest.submitState).toBe('sent');
    expect(latest.validationErrorKey).toBeNull();
  });

  it('blocks the send even when there is no profile but a verified Auth account exists', async () => {
    await renderHook();
    act(() => {
      latest.onEmailChange('auth-only@everest.engineering');
    });
    mockCheckEmailAvailability.mockResolvedValue({
      status: 'alreadyRegistered',
    });

    await act(async () => {
      await latest.submit();
    });

    expect(mockSendLink).not.toHaveBeenCalled();
    expect(latest.validationErrorKey).toBe('errorEmailAlreadyRegistered');
  });
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}
