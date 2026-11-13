import { act } from 'react';
import renderer from 'react-test-renderer';
import {
  checkEmailAvailability,
  checkRegistrationStatus,
} from '../../../services/registrationApi';
import {
  stashEmailLinkForDeferredAuthentication,
  confirmVerificationCode,
  establishRegistrationSession,
} from '../services/verificationSession';
import {
  clearVerifiedEmail,
  clearPendingRegistrationEmail,
  consumePendingRegistrationEmail,
  hasObservedUnverified,
  markUnverifiedObservation,
  peekPendingRegistrationEmail,
  setVerifiedEmail,
} from '../services/verifiedEmailSource';
import {
  VERIFICATION_POLL_INTERVAL_MS,
  useVerificationDetection,
} from './useVerificationDetection';

jest.mock('../../../services/registrationApi', () => ({
  checkRegistrationStatus: jest.fn(),
  checkEmailAvailability: jest.fn(),
}));

jest.mock('../services/verificationSession', () => ({
  confirmVerificationCode: jest.fn(),
  establishRegistrationSession: jest.fn(),
  stashEmailLinkForDeferredAuthentication: jest.fn(),
}));

jest.mock('../services/verifiedEmailSource', () => ({
  setVerifiedEmail: jest.fn(),
  clearVerifiedEmail: jest.fn(),
  consumePendingRegistrationEmail: jest.fn(),
  peekPendingRegistrationEmail: jest.fn(),
  clearPendingRegistrationEmail: jest.fn(),
  markUnverifiedObservation: jest.fn(),
  hasObservedUnverified: jest.fn(() => false),
}));

const mockMarkUnverifiedObservation = jest.mocked(markUnverifiedObservation);
const mockHasObservedUnverified = jest.mocked(hasObservedUnverified);
const mockClearPendingRegistrationEmail = jest.mocked(
  clearPendingRegistrationEmail,
);

const mockCheckRegistrationStatus = jest.mocked(checkRegistrationStatus);
const mockCheckEmailAvailability = jest.mocked(checkEmailAvailability);
const mockConfirmVerificationCode = jest.mocked(confirmVerificationCode);
const mockEstablishRegistrationSession = jest.mocked(
  establishRegistrationSession,
);
const mockStashEmailLinkForDeferredAuthentication = jest.mocked(
  stashEmailLinkForDeferredAuthentication,
);
const mockSetVerifiedEmail = jest.mocked(setVerifiedEmail);
const mockClearVerifiedEmail = jest.mocked(clearVerifiedEmail);
const mockConsumePendingRegistrationEmail = jest.mocked(
  consumePendingRegistrationEmail,
);
const mockPeekPendingRegistrationEmail = jest.mocked(
  peekPendingRegistrationEmail,
);

let latest: ReturnType<typeof useVerificationDetection>;
let onVerified: jest.Mock;
let onUnrecoverable: jest.Mock;
let probeActive = true;
let probePendingEmail: string | null = 'alice@everest.engineering';
let hookTree: renderer.ReactTestRenderer | undefined;
function HookProbe(): null {
  latest = useVerificationDetection({
    pendingEmail: probePendingEmail,
    active: probeActive,
    onVerified,
    onUnrecoverable,
  });
  return null;
}

async function renderHook(): Promise<void> {
  await act(async () => {
    hookTree = renderer.create(<HookProbe />);
  });
}

async function rerenderHook(): Promise<void> {
  await act(async () => {
    hookTree!.update(<HookProbe />);
  });
}

async function advanceOnePollInterval(): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(VERIFICATION_POLL_INTERVAL_MS);
  });
}

async function landWith(oobCode?: string): Promise<void> {
  await act(async () => {
    latest.handleLandingParameters({ mode: 'verifyEmail', oobCode });
  });
}

async function recheck(): Promise<void> {
  await act(async () => {
    latest.reCheck();
  });
}

describe('useVerificationDetection landing path', () => {
  beforeEach(() => {
    onVerified = jest.fn();
    onUnrecoverable = jest.fn();
    mockConfirmVerificationCode.mockReset();
    mockEstablishRegistrationSession.mockReset();
    mockSetVerifiedEmail.mockReset();
    mockClearVerifiedEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReturnValue(null);
    mockPeekPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    mockCheckRegistrationStatus.mockReset();
    mockCheckEmailAvailability.mockReset();
    mockCheckEmailAvailability.mockResolvedValue({ status: 'available' });
  });

  it('confirms, establishes, stores the handoff, and signals verified exactly once', async () => {
    mockConfirmVerificationCode.mockResolvedValue('alice@everest.engineering');
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    expect(latest.state).toBe('idle');

    await landWith('oob-1');

    expect(mockConfirmVerificationCode).toHaveBeenCalledWith('oob-1');
    expect(mockEstablishRegistrationSession).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockSetVerifiedEmail).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('verified');
  });

  it('classifies an invalid or reused code as unrecoverable without establishing', async () => {
    mockConfirmVerificationCode.mockRejectedValue(
      new Error('auth/invalid-action-code'),
    );

    await renderHook();
    await landWith('expired');

    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(onUnrecoverable).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('unrecoverable');
  });

  it('classifies other confirmation failures as transient', async () => {
    mockConfirmVerificationCode.mockRejectedValue(new Error('offline'));

    await renderHook();
    await landWith('oob-2');

    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(latest.state).toBe('transientError');
  });

  it('treats a missing identity as unrecoverable and clears any stale handoff', async () => {
    mockConfirmVerificationCode.mockResolvedValue(null);
    mockConsumePendingRegistrationEmail.mockReturnValue(null);

    await renderHook();
    await landWith('email-less');

    expect(mockClearVerifiedEmail).toHaveBeenCalledTimes(1);
    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(onUnrecoverable).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('unrecoverable');
  });

  it('prefers the recovered identity over the remembered pending email', async () => {
    mockConfirmVerificationCode.mockResolvedValue(
      'recovered@everest.engineering',
    );
    mockConsumePendingRegistrationEmail.mockReturnValue(
      'pending@everest.engineering',
    );
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    await landWith('oob-3');

    expect(mockEstablishRegistrationSession).toHaveBeenCalledWith(
      'recovered@everest.engineering',
    );
    expect(mockSetVerifiedEmail).toHaveBeenCalledWith(
      'recovered@everest.engineering',
    );
  });
});

describe('useVerificationDetection recovery path', () => {
  beforeEach(() => {
    onVerified = jest.fn();
    onUnrecoverable = jest.fn();
    mockConfirmVerificationCode.mockReset();
    mockEstablishRegistrationSession.mockReset();
    mockSetVerifiedEmail.mockReset();
    mockClearVerifiedEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReturnValue(null);
    mockPeekPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    mockCheckRegistrationStatus.mockReset();
    mockCheckEmailAvailability.mockReset();
    mockCheckEmailAvailability.mockResolvedValue({ status: 'available' });
  });

  it('classifies a transient establish outcome without storing the handoff', async () => {
    mockConfirmVerificationCode.mockResolvedValue('alice@everest.engineering');
    mockEstablishRegistrationSession.mockResolvedValue({
      ok: false,
      kind: 'transient',
    });

    await renderHook();
    await landWith('oob-1');

    expect(mockSetVerifiedEmail).not.toHaveBeenCalled();
    expect(latest.state).toBe('transientError');
  });

  it('routes unrecoverable establish outcomes through onUnrecoverable exactly once', async () => {
    mockConfirmVerificationCode.mockResolvedValue('alice@everest.engineering');
    mockEstablishRegistrationSession.mockResolvedValue({
      ok: false,
      kind: 'unrecoverable',
    });

    await renderHook();
    await landWith('oob-2');

    expect(mockSetVerifiedEmail).not.toHaveBeenCalled();
    expect(mockClearVerifiedEmail).toHaveBeenCalledTimes(1);
    expect(onUnrecoverable).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('unrecoverable');
  });

  it('stops an already-completed account with the duplicate state and no navigation', async () => {
    mockConfirmVerificationCode.mockResolvedValue('alice@everest.engineering');
    mockEstablishRegistrationSession.mockResolvedValue({
      ok: false,
      kind: 'alreadyCompleted',
    });

    await renderHook();
    await landWith('oob-duplicate');

    expect(mockSetVerifiedEmail).not.toHaveBeenCalled();
    expect(onVerified).not.toHaveBeenCalled();
    expect(onUnrecoverable).not.toHaveBeenCalled();
    expect(latest.state).toBe('alreadyRegistered');
  });

  it('keeps idle when reCheck finds the email still unverified', async () => {
    mockCheckRegistrationStatus.mockResolvedValue('unverified');

    await renderHook();
    await recheck();

    expect(mockCheckRegistrationStatus).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(latest.state).toBe('idle');
  });

  it('flags transient errors when the status check fails', async () => {
    mockCheckRegistrationStatus.mockResolvedValue('error');

    await renderHook();
    await recheck();

    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(latest.state).toBe('transientError');
  });

  it('stores the handoff and signals verified when reCheck finds a verified session', async () => {
    mockCheckRegistrationStatus.mockResolvedValue('verified');
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    await recheck();

    expect(mockEstablishRegistrationSession).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockSetVerifiedEmail).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('verified');
  });

  it('never navigates twice across repeated reChecks and landings', async () => {
    mockCheckRegistrationStatus.mockResolvedValue('verified');
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    await recheck();
    expect(onVerified).toHaveBeenCalledTimes(1);

    await recheck();
    await landWith('again');

    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(mockCheckRegistrationStatus).toHaveBeenCalledTimes(1);
    expect(mockConfirmVerificationCode).not.toHaveBeenCalled();
  });
});

describe('useVerificationDetection hosted-page fallback', () => {
  beforeEach(() => {
    onVerified = jest.fn();
    onUnrecoverable = jest.fn();
    mockConfirmVerificationCode.mockReset();
    mockEstablishRegistrationSession.mockReset();
    mockSetVerifiedEmail.mockReset();
    mockClearVerifiedEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReturnValue(null);
    mockPeekPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    mockCheckRegistrationStatus.mockReset();
    mockCheckEmailAvailability.mockReset();
    mockCheckEmailAvailability.mockResolvedValue({ status: 'available' });
  });

  it('resolves through the status flow when the code was already applied elsewhere', async () => {
    mockConfirmVerificationCode.mockRejectedValue(
      new Error('auth/invalid-action-code'),
    );
    mockPeekPendingRegistrationEmail.mockReturnValue(
      'alice@everest.engineering',
    );
    mockCheckRegistrationStatus.mockResolvedValue('verified');
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    await landWith('already-consumed');

    expect(mockCheckRegistrationStatus).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockEstablishRegistrationSession).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockSetVerifiedEmail).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('verified');
  });

  it('stays unrecoverable when no remembered identity exists for a consumed code', async () => {
    mockConfirmVerificationCode.mockRejectedValue(
      new Error('auth/invalid-action-code'),
    );

    await renderHook();
    await landWith('consumed-no-identity');

    expect(mockCheckRegistrationStatus).not.toHaveBeenCalled();
    expect(onUnrecoverable).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('unrecoverable');
  });
});

describe('useVerificationDetection awaited-verification polling', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    probeActive = true;
    onVerified = jest.fn();
    onUnrecoverable = jest.fn();
    mockConfirmVerificationCode.mockReset();
    mockEstablishRegistrationSession.mockReset();
    mockSetVerifiedEmail.mockReset();
    mockClearVerifiedEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReturnValue(null);
    mockPeekPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    mockCheckRegistrationStatus.mockReset();
    mockCheckEmailAvailability.mockReset();
    mockCheckEmailAvailability.mockResolvedValue({ status: 'available' });
    mockClearPendingRegistrationEmail.mockReset();
    mockMarkUnverifiedObservation.mockReset();
    mockHasObservedUnverified.mockReset();
    // Mirror the real service: both signals read/write the same flag.
    mockMarkUnverifiedObservation.mockImplementation(() => {
      mockHasObservedUnverified.mockReturnValue(true);
    });
    mockHasObservedUnverified.mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('auto-navigates only after witnessing unverified become verified', async () => {
    mockCheckRegistrationStatus
      .mockResolvedValueOnce('unverified')
      .mockResolvedValue('verified');
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();

    await advanceOnePollInterval();
    expect(mockMarkUnverifiedObservation).toHaveBeenCalledTimes(1);
    expect(onVerified).not.toHaveBeenCalled();

    await advanceOnePollInterval();
    expect(mockEstablishRegistrationSession).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('verified');
  });

  it('advances an active waiting tab when the account is already verified on first poll (link consumed in another browser)', async () => {
    mockCheckRegistrationStatus.mockResolvedValue('verified');
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    await advanceOnePollInterval();

    expect(mockEstablishRegistrationSession).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('verified');
  });

  it('waits silently when the account is already verified on first poll while inactive', async () => {
    probeActive = false;
    mockCheckRegistrationStatus.mockResolvedValue('verified');

    await renderHook();
    await advanceOnePollInterval();
    await advanceOnePollInterval();
    await advanceOnePollInterval();

    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(onVerified).not.toHaveBeenCalled();
    expect(latest.state).toBe('idle');
  });

  it('does not poll while inactive', async () => {
    probeActive = false;
    mockCheckRegistrationStatus.mockResolvedValue('unverified');

    await renderHook();
    await advanceOnePollInterval();
    await advanceOnePollInterval();

    expect(mockCheckRegistrationStatus).not.toHaveBeenCalled();
  });

  it('stops polling once the outcome settles', async () => {
    mockCheckRegistrationStatus
      .mockResolvedValueOnce('unverified')
      .mockResolvedValue('verified');
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    await advanceOnePollInterval();
    await advanceOnePollInterval();
    expect(mockCheckRegistrationStatus).toHaveBeenCalledTimes(2);

    await advanceOnePollInterval();
    await advanceOnePollInterval();

    expect(mockCheckRegistrationStatus).toHaveBeenCalledTimes(2);
  });

  it('does not settle a poll that finishes after Verify loses focus', async () => {
    let resolveStatus!: (status: 'verified') => void;
    mockCheckRegistrationStatus.mockReturnValue(
      new Promise<'verified'>((resolve) => {
        resolveStatus = resolve;
      }),
    );
    mockEstablishRegistrationSession.mockResolvedValue({ ok: true });

    await renderHook();
    await advanceOnePollInterval();

    probeActive = false;
    await rerenderHook();

    await act(async () => {
      resolveStatus('verified');
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(onVerified).not.toHaveBeenCalled();
    expect(latest.state).toBe('idle');
  });
});

describe('useVerificationDetection email-link sign-in landing', () => {
  async function landSignIn(oobCode?: string): Promise<void> {
    await act(async () => {
      latest.handleLandingParameters({ mode: 'signIn', oobCode });
    });
  }

  beforeEach(() => {
    probeActive = false;
    onVerified = jest.fn();
    onUnrecoverable = jest.fn();
    mockConfirmVerificationCode.mockReset();
    mockEstablishRegistrationSession.mockReset();
    mockStashEmailLinkForDeferredAuthentication.mockReset();
    mockStashEmailLinkForDeferredAuthentication.mockResolvedValue(undefined);
    mockSetVerifiedEmail.mockReset();
    mockClearVerifiedEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReset();
    mockConsumePendingRegistrationEmail.mockReturnValue(null);
    mockPeekPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    mockCheckRegistrationStatus.mockReset();
    mockCheckEmailAvailability.mockReset();
    mockCheckEmailAvailability.mockResolvedValue({ status: 'available' });
    mockClearPendingRegistrationEmail.mockReset();
  });

  it('stashes the link and settles verified without provisioning anything', async () => {
    await renderHook();
    await landSignIn('sig-code-1');

    expect(mockStashEmailLinkForDeferredAuthentication).toHaveBeenCalledTimes(
      1,
    );
    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(mockClearPendingRegistrationEmail).toHaveBeenCalledTimes(1);
    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(latest.state).toBe('verified');
  });

  it('treats a landing with no remembered email as unrecoverable', async () => {
    probePendingEmail = null;
    await renderHook();
    await landSignIn('sig-no-email');
    probePendingEmail = 'alice@everest.engineering';

    expect(mockStashEmailLinkForDeferredAuthentication).not.toHaveBeenCalled();
    expect(onVerified).not.toHaveBeenCalled();
    expect(latest.state).toBe('unrecoverable');
  });

  it('blocks a completed account at the landing with alreadyRegistered and never navigates', async () => {
    mockCheckEmailAvailability.mockResolvedValue({
      status: 'alreadyRegistered',
    });

    await renderHook();
    await landSignIn('sig-duplicate');

    expect(mockCheckEmailAvailability).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockStashEmailLinkForDeferredAuthentication).not.toHaveBeenCalled();
    expect(mockEstablishRegistrationSession).not.toHaveBeenCalled();
    expect(mockSetVerifiedEmail).not.toHaveBeenCalled();
    expect(onVerified).not.toHaveBeenCalled();
    expect(onUnrecoverable).not.toHaveBeenCalled();
    expect(latest.state).toBe('alreadyRegistered');
  });
});
