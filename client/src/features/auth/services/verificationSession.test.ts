import {
  applyActionCode,
  checkActionCode,
  signInWithCustomToken,
} from 'firebase/auth';
import { requestRegistrationSession } from '../../../services/registrationApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import {
  confirmVerificationCode,
  establishRegistrationSession,
  stashEmailLinkForDeferredAuthentication,
} from './verificationSession';
import {
  clearPendingAuthLink,
  peekPendingAuthLink,
} from './verifiedEmailSource';

jest.mock('firebase/auth', () => ({
  checkActionCode: jest.fn(),
  applyActionCode: jest.fn(),
  signInWithCustomToken: jest.fn(),
  signInWithEmailLink: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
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

describe('stashEmailLinkForDeferredAuthentication', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    clearPendingAuthLink();
  });

  it('stashes the current page URL without touching Firebase', async () => {
    await expect(
      stashEmailLinkForDeferredAuthentication(),
    ).resolves.toBeUndefined();

    expect(peekPendingAuthLink()).toBe(window.location.href);
  });

  it('overwrites a previously stashed link', async () => {
    window.history.replaceState(null, '', '/screen/verify?old=1');
    await stashEmailLinkForDeferredAuthentication();

    window.history.replaceState(
      null,
      '',
      '/screen/verify?mode=signIn&oobCode=xyz',
    );
    await stashEmailLinkForDeferredAuthentication();

    expect(peekPendingAuthLink()).toBe(window.location.href);
  });

  it('skips the page URL on native where window has no location', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as { Platform: { OS: string } };
    const originalOS = rn.Platform.OS;
    const locationDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'location',
    );

    rn.Platform.OS = 'android';
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: undefined,
    });

    try {
      await expect(
        stashEmailLinkForDeferredAuthentication(),
      ).resolves.toBeUndefined();

      expect(peekPendingAuthLink()).toBeNull();
    } finally {
      rn.Platform.OS = originalOS;

      if (locationDescriptor) {
        Object.defineProperty(window, 'location', locationDescriptor);
      }
    }
  });

  it('reconstructs Firebase email link URL when oobCode is provided', async () => {
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN =
      'everest-canteen-71e5a.firebaseapp.com';
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY = 'test-api-key';

    await stashEmailLinkForDeferredAuthentication('test-oob-code');

    expect(peekPendingAuthLink()).toBe(
      'https://everest-canteen-71e5a.firebaseapp.com/__/auth/action' +
        '?mode=signIn&oobCode=test-oob-code&apiKey=test-api-key',
    );
  });

  it('overwrites previously stashed link with reconstructed URL', async () => {
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN =
      'everest-canteen-71e5a.firebaseapp.com';
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY = 'test-api-key';

    await stashEmailLinkForDeferredAuthentication('first-oob');
    await stashEmailLinkForDeferredAuthentication('second-oob');

    expect(peekPendingAuthLink()).toContain('oobCode=second-oob');
  });
});
