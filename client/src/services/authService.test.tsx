jest.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  sendSignInLinkToEmail: jest.fn(),
  signOut: jest.fn(async () => undefined),
}));

jest.mock('./firebase', () => ({
  getFirebaseAuth: jest.fn(() => ({ mockAuthInstance: true })),
}));

import {
  createUserWithEmailAndPassword,
  sendSignInLinkToEmail,
} from 'firebase/auth';
import { createAccountAndSendVerification } from './authService';

const mockCreateUser = jest.mocked(createUserWithEmailAndPassword);
const mockSendSignInLinkToEmail = jest.mocked(sendSignInLinkToEmail);

describe('createAccountAndSendVerification', () => {
  const ORIGINAL_ENV = { ...process.env };
  const consoleLogSpy = jest.spyOn(console, 'log');
  const getRandomValuesSpy = jest.spyOn(globalThis.crypto, 'getRandomValues');

  beforeAll(() => {
    process.env.EXPO_PUBLIC_VERIFICATION_CONTINUE_URL =
      'http://localhost:8081/register';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
    consoleLogSpy.mockRestore();
    getRandomValuesSpy.mockRestore();
  });

  beforeEach(() => {
    mockCreateUser.mockReset();
    mockSendSignInLinkToEmail.mockReset();
    consoleLogSpy.mockClear();
    getRandomValuesSpy.mockImplementation((array) => {
      (array as unknown as Uint8Array).fill(7);
      return array;
    });
  });

  it('creates the account then sends verification with the configured continue URL', async () => {
    const user = { uid: 'u1', emailVerified: false };
    mockCreateUser.mockResolvedValue({ user } as never);
    mockSendSignInLinkToEmail.mockResolvedValue(undefined as never);

    await expect(
      createAccountAndSendVerification('alice@everest.engineering'),
    ).resolves.toStrictEqual({ kind: 'sent' });

    expect(mockCreateUser).toHaveBeenCalledTimes(1);
    expect(mockCreateUser).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'alice@everest.engineering',
      expect.any(String),
    );
    expect(mockSendSignInLinkToEmail).toHaveBeenCalledWith(
      { mockAuthInstance: true },
      'alice@everest.engineering',
      {
        url: expect.stringContaining('src=verify-return'),
        handleCodeInApp: true,
      },
    );
  });

  it('generates an unusable random password via Web Crypto and never logs it', async () => {
    const user = { uid: 'u1' };
    mockCreateUser.mockResolvedValue({ user } as never);
    mockSendSignInLinkToEmail.mockResolvedValue(undefined as never);

    await createAccountAndSendVerification('alice@everest.engineering');

    expect(getRandomValuesSpy).toHaveBeenCalled();
    const password = mockCreateUser.mock.calls[0]?.[2] as string;
    expect(password.length).toBeGreaterThanOrEqual(32);
    expect(password).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(consoleLogSpy).not.toHaveBeenCalledWith(
      expect.stringContaining(password),
    );
  });

  it.each([
    ['auth/email-already-in-use', 'emailAlreadyInUse'],
    ['auth/network-request-failed', 'networkError'],
    ['auth/too-many-requests', 'rateLimited'],
  ])('maps %s to kind %s', async (code, expectedKind) => {
    mockCreateUser.mockRejectedValue({ code });

    const result = await createAccountAndSendVerification(
      'alice@everest.engineering',
    );

    expect(result.kind).toBe(expectedKind);
    expect(mockSendSignInLinkToEmail).not.toHaveBeenCalled();
  });

  it('maps any other SDK failure to unknownError without crashing', async () => {
    mockCreateUser.mockRejectedValue(new Error('something else'));

    await expect(
      createAccountAndSendVerification('alice@everest.engineering'),
    ).resolves.toStrictEqual({ kind: 'unknownError' });
  });
});
