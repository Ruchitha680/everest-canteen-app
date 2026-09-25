import {
  constants,
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
} from 'node:crypto';
import { decryptPassword, PasswordCipherError } from './passwordCipherService';

jest.mock('node:crypto', () => {
  const actual = jest.requireActual('node:crypto');
  return { ...actual, privateDecrypt: jest.fn(actual.privateDecrypt) };
});

const keyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privateKeyPem = keyPair.privateKey.export({
  type: 'pkcs8',
  format: 'pem',
}) as string;
const publicKeyPem = keyPair.publicKey.export({
  type: 'spki',
  format: 'pem',
}) as string;

function encryptWithPublic(plaintext: string): string {
  const buffer = publicEncrypt(
    { key: publicKeyPem, padding: constants.RSA_PKCS1_PADDING },
    Buffer.from(plaintext, 'utf8'),
  );
  return `enc:${buffer.toString('base64')}`;
}

beforeEach(() => {
  process.env.LOGIN_PRIVATE_KEY = privateKeyPem;
});

afterEach(() => {
  delete process.env.LOGIN_PRIVATE_KEY;
});

describe('decryptPassword', () => {
  it('round-trips a password encrypted with the matching public key', () => {
    expect(decryptPassword(encryptWithPublic('Suhail@49512'))).toBe(
      'Suhail@49512',
    );
  });

  it('decrypts passwords containing spaces and unicode', () => {
    const tricky = 'P ass wörd @123!';
    expect(decryptPassword(encryptWithPublic(tricky))).toBe(tricky);
  });

  it('rejects plaintext passwords with MISSING_PREFIX', () => {
    expect(() => decryptPassword('Suhail@49512')).toThrowError(
      expect.objectContaining<Partial<PasswordCipherError>>({
        code: 'MISSING_PREFIX',
      }),
    );
  });

  it('rejects a bare prefix as malformed', () => {
    expect(() => decryptPassword('enc:')).toThrowError(
      expect.objectContaining<Partial<PasswordCipherError>>({
        code: 'MALFORMED_CIPHERTEXT',
      }),
    );
  });

  it('rejects a multiline payload as malformed', () => {
    expect(() => decryptPassword('enc:abc\ndef')).toThrowError(
      expect.objectContaining<Partial<PasswordCipherError>>({
        code: 'MALFORMED_CIPHERTEXT',
      }),
    );
  });

  it('rejects ciphertext that does not decrypt to anything', () => {
    expect(() => decryptPassword('enc:%%%not-base64%%%')).toThrowError();
  });

  it('fails when the private key is not configured', () => {
    delete process.env.LOGIN_PRIVATE_KEY;
    expect(() => decryptPassword(encryptWithPublic('secret'))).toThrow(
      /LOGIN_PRIVATE_KEY/,
    );
  });

  it('rejects ciphertext whose length mismatches the private key', () => {
    jest.mocked(privateDecrypt).mockImplementationOnce(() => {
      throw new Error('bad decrypt');
    });

    expect(() =>
      decryptPassword(`enc:${Buffer.alloc(128).toString('base64')}`),
    ).toThrowError(
      expect.objectContaining<Partial<PasswordCipherError>>({
        code: 'DECRYPT_FAILED',
      }),
    );
  });

  it('rejects a decrypted block with an invalid PKCS#1 header', () => {
    jest
      .mocked(privateDecrypt)
      .mockImplementationOnce(() => Buffer.alloc(20, 7));

    expect(() => decryptPassword(encryptWithPublic('secret'))).toThrowError(
      expect.objectContaining<Partial<PasswordCipherError>>({
        code: 'DECRYPT_FAILED',
      }),
    );
  });

  it('rejects a decrypted block with an empty message', () => {
    jest
      .mocked(privateDecrypt)
      .mockImplementationOnce(() =>
        Buffer.from([0, 2, 255, 1, 2, 3, 4, 5, 6, 7, 8, 0]),
      );

    expect(() => decryptPassword(encryptWithPublic('secret'))).toThrowError(
      expect.objectContaining<Partial<PasswordCipherError>>({
        code: 'MALFORMED_CIPHERTEXT',
      }),
    );
  });

  it('rejects a decrypted block whose separator sits too early', () => {
    jest
      .mocked(privateDecrypt)
      .mockImplementationOnce(() =>
        Buffer.from([0, 2, 17, 34, 0, 0, 0, 0, 0, 0, 0]),
      );

    expect(() => decryptPassword(encryptWithPublic('secret'))).toThrowError(
      expect.objectContaining<Partial<PasswordCipherError>>({
        code: 'DECRYPT_FAILED',
      }),
    );
  });
});
