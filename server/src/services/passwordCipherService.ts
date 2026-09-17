import { constants, privateDecrypt } from 'node:crypto';
import { getLoginPrivateKey } from '../config/env';

const ENCRYPTED_PASSWORD_PREFIX = 'enc:';

const VALID_CIPHERTEXT_LENGTHS = new Set([128, 256, 512, 1024]);

export type PasswordCipherErrorCode =
  'MISSING_PREFIX' | 'MALFORMED_CIPHERTEXT' | 'DECRYPT_FAILED';

export class PasswordCipherError extends Error {
  code: PasswordCipherErrorCode;

  constructor(code: PasswordCipherErrorCode, message: string) {
    super(message);
    this.name = 'PasswordCipherError';
    this.code = code;
  }
}

function isEncryptedPassword(value: string): boolean {
  return value.startsWith(ENCRYPTED_PASSWORD_PREFIX);
}

export function decryptPassword(cipherBlob: string): string {
  if (!isEncryptedPassword(cipherBlob)) {
    throw new PasswordCipherError(
      'MISSING_PREFIX',
      'Password must be sent as ciphertext.',
    );
  }

  const encoded = cipherBlob.slice(ENCRYPTED_PASSWORD_PREFIX.length).trim();
  if (encoded.length === 0 || encoded.includes('\n')) {
    throw new PasswordCipherError(
      'MALFORMED_CIPHERTEXT',
      'Password payload is malformed.',
    );
  }

  const buffer = Buffer.from(encoded, 'base64');
  if (buffer.length === 0 || !VALID_CIPHERTEXT_LENGTHS.has(buffer.length)) {
    throw new PasswordCipherError(
      'MALFORMED_CIPHERTEXT',
      'Password payload is malformed.',
    );
  }

  const privateKey = getLoginPrivateKey();

  let block: Buffer;
  try {
    block = privateDecrypt(
      { key: privateKey, padding: constants.RSA_NO_PADDING },
      buffer,
    );
  } catch {
    throw new PasswordCipherError(
      'DECRYPT_FAILED',
      'Password could not be decrypted.',
    );
  }

  const message = stripPkcs1V15Padding(block);
  const password = message.toString('utf8');
  if (password.length === 0) {
    throw new PasswordCipherError(
      'MALFORMED_CIPHERTEXT',
      'Password payload is empty.',
    );
  }
  return password;
}

function stripPkcs1V15Padding(block: Buffer): Buffer {
  if (block.length < 11 || block[0] !== 0x00 || block[1] !== 0x02) {
    throw new PasswordCipherError(
      'DECRYPT_FAILED',
      'Password could not be decrypted.',
    );
  }

  const separator = block.indexOf(0, 2);
  if (separator === -1 || separator < 10) {
    throw new PasswordCipherError(
      'DECRYPT_FAILED',
      'Password could not be decrypted.',
    );
  }

  return block.subarray(separator + 1);
}
