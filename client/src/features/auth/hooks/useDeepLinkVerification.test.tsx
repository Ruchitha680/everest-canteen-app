import { act } from 'react';
import renderer from 'react-test-renderer';
import { signInWithEmailLink } from 'firebase/auth';
import strings from '../../../constants/strings.json';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { checkEmailAvailability } from '../../../services/registrationApi';
import {
  peekPendingRegistrationEmail,
  rememberPendingAuthLink,
  setVerifiedEmail,
} from '../services/verifiedEmailSource';
import { useDeepLinkVerification } from './useDeepLinkVerification';

jest.mock('firebase/auth', () => ({
  signInWithEmailLink: jest.fn(),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: jest.fn(() => ({ mockAuthInstance: true })),
}));

jest.mock('../../../services/registrationApi', () => ({
  checkEmailAvailability: jest.fn(),
}));

jest.mock('../services/verifiedEmailSource', () => ({
  peekPendingRegistrationEmail: jest.fn(),
  rememberPendingAuthLink: jest.fn(),
  setVerifiedEmail: jest.fn(),
}));

const mockSignInWithEmailLink = jest.mocked(signInWithEmailLink);
const mockGetFirebaseAuth = jest.mocked(getFirebaseAuth);
const mockCheckEmailAvailability = jest.mocked(checkEmailAvailability);
const mockPeekPendingRegistrationEmail = jest.mocked(
  peekPendingRegistrationEmail,
);
const mockRememberPendingAuthLink = jest.mocked(rememberPendingAuthLink);
const mockSetVerifiedEmail = jest.mocked(setVerifiedEmail);

let latest: ReturnType<typeof useDeepLinkVerification>;
let probeMode: string | undefined;
let probeOobCode: string | undefined;
let probeEmail: string | undefined;
function HookProbe(): null {
  latest = useDeepLinkVerification({
    mode: probeMode,
    oobCode: probeOobCode,
    email: probeEmail,
  });
  return null;
}

async function renderHook(): Promise<void> {
  await act(async () => {
    renderer.create(<HookProbe />);
  });
}

async function landWith(overrides: {
  mode?: string;
  oobCode?: string;
  email?: string;
}): Promise<void> {
  probeMode = overrides.mode ?? 'signIn';
  probeOobCode = overrides.oobCode ?? 'oob-1';
  probeEmail = overrides.email;
  await renderHook();
}

describe('useDeepLinkVerification', () => {
  beforeEach(() => {
    mockCheckEmailAvailability.mockReset();
    mockPeekPendingRegistrationEmail.mockReset();
    mockRememberPendingAuthLink.mockReset();
    mockSetVerifiedEmail.mockReset();
    mockSignInWithEmailLink.mockReset();
    mockGetFirebaseAuth.mockReset();
    mockCheckEmailAvailability.mockResolvedValue({ status: 'available' });
    mockGetFirebaseAuth.mockReturnValue({ mockAuthInstance: true } as never);
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    probeMode = undefined;
    probeOobCode = undefined;
    probeEmail = undefined;
  });

  it('consumes the sign-in link to verify the account when opened in a different browser with no remembered email', async () => {
    await landWith({ email: 'alice@everest.engineering' });

    expect(mockCheckEmailAvailability).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(mockSignInWithEmailLink).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'alice@everest.engineering',
      expect.stringContaining('oobCode=oob-1'),
    );
    expect(mockRememberPendingAuthLink).not.toHaveBeenCalled();
    expect(mockSetVerifiedEmail).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
    expect(latest.isProcessing).toBe(false);
    expect(latest.error).toBeNull();
    expect(latest.verifiedEmail).toBe('alice@everest.engineering');
  });

  it('shows the session-expired error when neither local storage nor the URL provides an email', async () => {
    await landWith({});

    expect(mockCheckEmailAvailability).not.toHaveBeenCalled();
    expect(mockRememberPendingAuthLink).not.toHaveBeenCalled();
    expect(mockSignInWithEmailLink).not.toHaveBeenCalled();
    expect(mockSetVerifiedEmail).not.toHaveBeenCalled();
    expect(latest.isProcessing).toBe(false);
    expect(latest.error).toBe(strings.auth.verify.sessionExpired);
    expect(latest.verifiedEmail).toBeNull();
  });

  it('keeps the deferred stash-only flow when the opening browser remembers the sending email', async () => {
    mockPeekPendingRegistrationEmail.mockReturnValue('bob@everest.engineering');
    await landWith({ email: 'bob@everest.engineering' });

    expect(mockCheckEmailAvailability).toHaveBeenCalledWith(
      'bob@everest.engineering',
    );
    expect(mockRememberPendingAuthLink).toHaveBeenCalled();
    expect(mockSignInWithEmailLink).not.toHaveBeenCalled();
    expect(mockSetVerifiedEmail).toHaveBeenCalledWith(
      'bob@everest.engineering',
    );
    expect(latest.isProcessing).toBe(false);
    expect(latest.error).toBeNull();
    expect(latest.verifiedEmail).toBe('bob@everest.engineering');
  });

  it('prefers the remembered registration email over the URL email', async () => {
    mockPeekPendingRegistrationEmail.mockReturnValue('bob@everest.engineering');
    await landWith({ email: 'alice@everest.engineering' });

    expect(mockCheckEmailAvailability).toHaveBeenCalledWith(
      'bob@everest.engineering',
    );
    expect(mockRememberPendingAuthLink).toHaveBeenCalled();
    expect(mockSignInWithEmailLink).not.toHaveBeenCalled();
    expect(mockSetVerifiedEmail).toHaveBeenCalledWith(
      'bob@everest.engineering',
    );
    expect(latest.verifiedEmail).toBe('bob@everest.engineering');
  });

  it('maps a failed sign-in link consumption to the session-expired error', async () => {
    mockSignInWithEmailLink.mockRejectedValue(
      new Error('auth/invalid-action-code'),
    );
    await landWith({ email: 'alice@everest.engineering' });

    expect(mockSignInWithEmailLink).toHaveBeenCalled();
    expect(mockRememberPendingAuthLink).not.toHaveBeenCalled();
    expect(mockSetVerifiedEmail).not.toHaveBeenCalled();
    expect(latest.isProcessing).toBe(false);
    expect(latest.error).toBe(strings.auth.verify.sessionExpired);
    expect(latest.verifiedEmail).toBeNull();
  });
});
