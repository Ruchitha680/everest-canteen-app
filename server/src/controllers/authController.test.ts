import { constants, generateKeyPairSync, publicEncrypt } from 'node:crypto';
import type { Request, Response } from 'express';
import { loginHandler, setPasswordHandler } from './authController';

const mockSignInServerSide = jest.fn();
const mockCreateCustomToken = jest.fn();
const mockSetPasswordForUser = jest.fn();

jest.mock('../services/firebaseAuthService', () => ({
  signInWithPasswordServerSide: (...args: unknown[]) =>
    mockSignInServerSide(...args),
  createSignInCustomToken: (...args: unknown[]) =>
    mockCreateCustomToken(...args),
  setPasswordForUser: (...args: unknown[]) => mockSetPasswordForUser(...args),
}));

const keyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privateKeyPem = keyPair.privateKey.export({
  type: 'pkcs8',
  format: 'pem',
}) as string;
const publicKeyPem = keyPair.publicKey.export({
  type: 'spki',
  format: 'pem',
}) as string;

const foreignKeyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const foreignPublicKeyPem = foreignKeyPair.publicKey.export({
  type: 'spki',
  format: 'pem',
}) as string;

function encryptWith(publicKeyPemValue: string, password: string): string {
  const buffer = publicEncrypt(
    { key: publicKeyPemValue, padding: constants.RSA_PKCS1_PADDING },
    Buffer.from(password, 'utf8'),
  );
  return `enc:${buffer.toString('base64')}`;
}

function ciphertext(password: string): string {
  return encryptWith(publicKeyPem, password);
}

function foreignCiphertext(password: string): string {
  return encryptWith(foreignPublicKeyPem, password);
}

function makeResponse(): {
  status: jest.Mock;
  json: jest.Mock;
  res: Partial<Response>;
} {
  const status = jest.fn();
  const json = jest.fn();
  const res = {
    status: status.mockReturnThis(),
    json,
  } as unknown as Partial<Response>;
  return { status, json, res };
}

function makeRequest(
  overrides: Partial<Request> & { uid?: string } = {},
): Request {
  return {
    body: {},
    headers: {},
    ...overrides,
  } as unknown as Request;
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
  process.env.CHEF_EMAIL = 'chef.example@gmail.com';
  process.env.LOGIN_PRIVATE_KEY = privateKeyPem;
  mockSignInServerSide.mockReset().mockResolvedValue({
    kind: 'ok',
    uid: 'uid-1',
    email: 'me@everest.engineering',
  });
  mockCreateCustomToken.mockReset().mockResolvedValue('custom-token-1');
  mockSetPasswordForUser.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_USER_DOMAIN;
  delete process.env.CHEF_EMAIL;
  delete process.env.LOGIN_PRIVATE_KEY;
});

describe('loginHandler', () => {
  it('returns a custom token after decrypting and verifying credentials', async () => {
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'Me@Everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(mockSignInServerSide).toHaveBeenCalledWith(
      'Me@Everest.engineering',
      'Suhail@49512',
    );
    expect(mockCreateCustomToken).toHaveBeenCalledWith('uid-1');
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ token: 'custom-token-1' });
  });

  it('rejects a missing email with INVALID_EMAIL', async () => {
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({ body: { password: 'enc:xyz' } }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_EMAIL' }),
      }),
    );
    expect(mockSignInServerSide).not.toHaveBeenCalled();
  });

  it('rejects a non-accepted domain with INVALID_DOMAIN', async () => {
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({ body: { email: 'x@gmail.com', password: 'enc:xyz' } }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_DOMAIN' }),
      }),
    );
  });

  it('rejects a missing password payload', async () => {
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({ body: { email: 'me@everest.engineering' } }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'INVALID_ENCRYPTED_PASSWORD',
        }),
      }),
    );
  });

  it('rejects a plaintext password with a ciphertext-only error', async () => {
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: { email: 'me@everest.engineering', password: 'Suhail@49512' },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_ENCRYPTED_PASSWORD' }),
      }),
    );
    expect(mockSignInServerSide).not.toHaveBeenCalled();
  });

  it('surfaces any other decryption failure as bad credentials', async () => {
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: foreignCiphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_CREDENTIALS' }),
      }),
    );
  });

  it('maps invalidCredentials to a 401 without leaking details', async () => {
    mockSignInServerSide.mockResolvedValue({ kind: 'invalidCredentials' });
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_CREDENTIALS' }),
      }),
    );
  });

  it('maps userDisabled to 403', async () => {
    mockSignInServerSide.mockResolvedValue({ kind: 'userDisabled' });
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'ACCOUNT_DISABLED' }),
      }),
    );
  });

  it('maps rateLimited to 429', async () => {
    mockSignInServerSide.mockResolvedValue({ kind: 'rateLimited' });
    const { status, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(429);
  });

  it('refuses when the verified identity does not match the requested email', async () => {
    mockSignInServerSide.mockResolvedValue({
      kind: 'ok',
      uid: 'uid-1',
      email: 'other@everest.engineering',
    });
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_CREDENTIALS' }),
      }),
    );
  });

  it('admits the configured chef email despite a non-company domain', async () => {
    mockSignInServerSide.mockResolvedValue({
      kind: 'ok',
      uid: 'chef-uid',
      email: 'chef.example@gmail.com',
    });
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'Chef.Example@Gmail.com',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(mockSignInServerSide).toHaveBeenCalledWith(
      'Chef.Example@Gmail.com',
      'Suhail@49512',
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ token: 'custom-token-1' });
  });

  it('reports a 500 when minting the custom token fails', async () => {
    mockCreateCustomToken.mockRejectedValue(new Error('auth backend down'));
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INTERNAL' }),
      }),
    );
  });

  it('lets the domain check stand in when the chef email is not configured', async () => {
    delete process.env.CHEF_EMAIL;
    const { status, json, res } = makeResponse();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      jest.fn(),
    );

    expect(mockSignInServerSide).toHaveBeenCalledWith(
      'me@everest.engineering',
      'Suhail@49512',
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ token: 'custom-token-1' });
  });

  it('forwards unexpected sign-in failures to the error handler', async () => {
    const error = new Error('identity platform down');
    mockSignInServerSide.mockRejectedValue(error);
    const { res } = makeResponse();
    const next = jest.fn();

    await loginHandler(
      makeRequest({
        body: {
          email: 'me@everest.engineering',
          password: ciphertext('Suhail@49512'),
        },
      }),
      res as Response,
      next,
    );

    expect(next).toHaveBeenCalledWith(error);
  });
});

describe('setPasswordHandler', () => {
  it('decrypts and applies the password for the authenticated user', async () => {
    const { status, json, res } = makeResponse();

    await setPasswordHandler(
      makeRequest({
        uid: 'uid-9',
        body: { password: ciphertext('Suhail@49512') },
      }),
      res as Response,
      jest.fn(),
    );

    expect(mockSetPasswordForUser).toHaveBeenCalledWith(
      'uid-9',
      'Suhail@49512',
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ ok: true });
  });

  it('rejects a missing password payload', async () => {
    const { status, res } = makeResponse();

    await setPasswordHandler(
      makeRequest({ uid: 'uid-9', body: {} }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(mockSetPasswordForUser).not.toHaveBeenCalled();
  });

  it('reports a decryption failure instead of applying anything', async () => {
    const { status, json, res } = makeResponse();

    await setPasswordHandler(
      makeRequest({
        uid: 'uid-9',
        body: { password: foreignCiphertext('Suhail@49512') },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'INVALID_ENCRYPTED_PASSWORD' }),
      }),
    );
    expect(mockSetPasswordForUser).not.toHaveBeenCalled();
  });

  it('maps weak-password failures to a 400 WEAK_PASSWORD', async () => {
    mockSetPasswordForUser.mockRejectedValue(
      new Error('Invalid string: password must be at least 8 characters'),
    );
    const { status, json, res } = makeResponse();

    await setPasswordHandler(
      makeRequest({
        uid: 'uid-9',
        body: { password: ciphertext('weak') },
      }),
      res as Response,
      jest.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'WEAK_PASSWORD' }),
      }),
    );
  });

  it('lets non-weak set-password failures reach the error handler', async () => {
    const error = new Error('firestore down');
    mockSetPasswordForUser.mockRejectedValue(error);
    const { res } = makeResponse();
    const next = jest.fn();

    await setPasswordHandler(
      makeRequest({
        uid: 'uid-9',
        body: { password: ciphertext('Suhail@49512') },
      }),
      res as Response,
      next,
    );

    expect(next).toHaveBeenCalledWith(error);
  });
});
