import { constants, generateKeyPairSync, privateDecrypt } from 'node:crypto';

import { encryptPassword } from './passwordEncryption';

const ENCRYPTED_PASSWORD_PREFIX = 'enc:';

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const publicKeyPem = publicKey.export({
  type: 'spki',
  format: 'pem',
}) as string;
const privateKeyPem = privateKey.export({
  type: 'pkcs8',
  format: 'pem',
}) as string;

function decryptPassword(payload: string): string {
  const encoded = payload.slice(ENCRYPTED_PASSWORD_PREFIX.length);
  const block = privateDecrypt(
    { key: privateKeyPem, padding: constants.RSA_NO_PADDING },
    Buffer.from(encoded, 'base64'),
  );
  const separator = block.indexOf(0, 2);
  return block.subarray(separator + 1).toString('utf8');
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_LOGIN_PUBLIC_KEY = publicKeyPem;
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_LOGIN_PUBLIC_KEY;
});

describe('encryptPassword', () => {
  it('prefixes the ciphertext and round-trips to the original password', () => {
    const payload = encryptPassword('Suhail@49512');
    expect(payload).not.toBeNull();
    expect(payload).toMatch(/^enc:/);
    expect(payload).not.toContain('Suhail@49512');

    const decrypted = decryptPassword(payload as string);
    expect(decrypted).toBe('Suhail@49512');
  });

  it('produces different ciphertext for the same password (random padding)', () => {
    const first = encryptPassword('Suhail@49512');
    const second = encryptPassword('Suhail@49512');
    expect(first).not.toBe(second);
  });

  it('returns null when the public key is not configured', () => {
    delete process.env.EXPO_PUBLIC_LOGIN_PUBLIC_KEY;
    expect(encryptPassword('Suhail@49512')).toBeNull();
  });
});
