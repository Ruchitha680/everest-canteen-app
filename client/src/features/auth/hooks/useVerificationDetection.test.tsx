import { act } from 'react';
import renderer from 'react-test-renderer';
import { checkRegistrationStatus } from '../../../services/registrationApi';
import {
  confirmVerificationCode,
  establishRegistrationSession,
} from '../services/verificationSession';
import {
  clearVerifiedEmail,
  consumePendingRegistrationEmail,
  peekPendingRegistrationEmail,
  setVerifiedEmail,
} from '../services/verifiedEmailSource';
import { useVerificationDetection } from './useVerificationDetection';

jest.mock('../../../services/registrationApi', () => ({
  checkRegistrationStatus: jest.fn(),
}));

jest.mock('../services/verificationSession', () => ({
  confirmVerificationCode: jest.fn(),
  establishRegistrationSession: jest.fn(),
}));

jest.mock('../services/verifiedEmailSource', () => ({
  setVerifiedEmail: jest.fn(),
  clearVerifiedEmail: jest.fn(),
  consumePendingRegistrationEmail: jest.fn(),
  peekPendingRegistrationEmail: jest.fn(),
  clearPendingRegistrationEmail: jest.fn(),
}));

const mockCheckRegistrationStatus = jest.mocked(checkRegistrationStatus);
const mockConfirmVerificationCode = jest.mocked(confirmVerificationCode);
const mockEstablishRegistrationSession = jest.mocked(
  establishRegistrationSession,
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
function HookProbe(): null {
  latest = useVerificationDetection({
    pendingEmail: 'alice@everest.engineering',
    active: true,
    onVerified,
    onUnrecoverable,
  });
  return null;
}

async function renderHook(): Promise<void> {
  await act(async () => {
    renderer.create(<HookProbe />);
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
