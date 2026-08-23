import {
  applyActionCode,
  checkActionCode,
  signInWithCustomToken,
  signInWithEmailLink,
} from 'firebase/auth';
import { requestRegistrationSession } from '../../../services/registrationApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import {
  completeSignInFromEmailLink,
  confirmVerificationCode,
  establishRegistrationSession,
} from './verificationSession';

jest.mock('firebase/auth', () => ({
  checkActionCode: jest.fn(),
  applyActionCode: jest.fn(),
  signInWithCustomToken: jest.fn(),
  signInWithEmailLink: jest.fn(),
}));

jest.mock('../../../services/registrationApi', () => ({
  requestRegistrationSession: jest.fn(),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: jest.fn(() => ({ mockAuthInstance: true })),
}));

const mockCheckActionCode = jest.mocked(checkActionCode);
const mockApplyActionCode = jest.mocked(applyActionCode);
const mockSignInWithCustomToken = jest.mocked(signInWithCustomToken);
const mockSignInWithEmailLink = jest.mocked(signInWithEmailLink);
const mockRequestRegistrationSession = jest.mocked(requestRegistrationSession);
const mockGetFirebaseAuth = jest.mocked(getFirebaseAuth);

describe('confirmVerificationCode', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetFirebaseAuth.mockReturnValue({
      mockAuthInstance: true,
    } as never);
  });

  it('applies the action code and resolves the recovered email', async () => {
    mockCheckActionCode.mockResolvedValue({
      data: { email: 'alice@everest.engineering' },
    } as never);
    mockApplyActionCode.mockResolvedValue(undefined as never);

    await expect(confirmVerificationCode('oob-1')).resolves.toBe(
      'alice@everest.engineering',
    );
    expect(mockApplyActionCode).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'oob-1',
    );
  });

  it('resolves null when the action code carries no email', async () => {
    mockCheckActionCode.mockResolvedValue({ data: {} } as never);
    mockApplyActionCode.mockResolvedValue(undefined as never);

    await expect(confirmVerificationCode('oob-2')).resolves.toBeNull();
    expect(mockApplyActionCode).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'oob-2',
    );
  });

  it('propagates failures so callers can classify them', async () => {
    mockCheckActionCode.mockRejectedValue(
      new Error('auth/invalid-action-code'),
    );

    await expect(confirmVerificationCode('bad')).rejects.toThrow(
      'auth/invalid-action-code',
    );
    expect(mockApplyActionCode).not.toHaveBeenCalled();
  });
});

describe('establishRegistrationSession', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetFirebaseAuth.mockReturnValue({
      mockAuthInstance: true,
    } as never);
  });

  it('exchanges the email for a token and silently signs in', async () => {
    mockRequestRegistrationSession.mockResolvedValue({
      ok: true,
      token: 'tok-1',
    });
    mockSignInWithCustomToken.mockResolvedValue({} as never);

    await expect(
      establishRegistrationSession('alice@everest.engineering'),
    ).resolves.toStrictEqual({ ok: true });
    expect(mockSignInWithCustomToken).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'tok-1',
    );
  });

  it('forwards unrecoverable API outcomes without signing in', async () => {
    mockRequestRegistrationSession.mockResolvedValue({
      ok: false,
      kind: 'unrecoverable',
    });

    await expect(
      establishRegistrationSession('ghost@everest.engineering'),
    ).resolves.toStrictEqual({ ok: false, kind: 'unrecoverable' });
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('maps a failed silent sign-in to a transient outcome', async () => {
    mockRequestRegistrationSession.mockResolvedValue({
      ok: true,
      token: 'tok-1',
    });
    mockSignInWithCustomToken.mockRejectedValue(new Error('sign-in failed'));

    await expect(
      establishRegistrationSession('alice@everest.engineering'),
    ).resolves.toStrictEqual({ ok: false, kind: 'transient' });
  });
});

describe('completeSignInFromEmailLink', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetFirebaseAuth.mockReturnValue({
      mockAuthInstance: true,
    } as never);
  });

  it('signs the user in with the current page URL as the email link', async () => {
    mockSignInWithEmailLink.mockResolvedValue({
      user: { uid: 'u1' },
    } as never);

    await expect(
      completeSignInFromEmailLink('alice@everest.engineering'),
    ).resolves.toBeUndefined();

    expect(mockSignInWithEmailLink).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'alice@everest.engineering',
      window.location.href,
    );
  });

  it('propagates SDK failures to the caller', async () => {
    mockSignInWithEmailLink.mockRejectedValue(
      new Error('auth/invalid-action-code'),
    );

    await expect(
      completeSignInFromEmailLink('alice@everest.engineering'),
    ).rejects.toThrow('auth/invalid-action-code');
  });
});
