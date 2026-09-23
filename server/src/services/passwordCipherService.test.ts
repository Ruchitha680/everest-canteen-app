import { constants, generateKeyPairSync, publicEncrypt } from 'node:crypto';
import { decryptPassword, PasswordCipherError } from './passwordCipherService';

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
});
