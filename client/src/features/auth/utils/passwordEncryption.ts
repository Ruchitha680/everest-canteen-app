import JSEncrypt from 'jsencrypt';

const ENCRYPTED_PASSWORD_PREFIX = 'enc:';

function getLoginPublicKey(): string {
  return (process.env.EXPO_PUBLIC_LOGIN_PUBLIC_KEY ?? '').trim();
}

export function encryptPassword(password: string): string | null {
  const publicKey = getLoginPublicKey();
  if (!publicKey) {
    return null;
  }

  const rsa = new JSEncrypt();
  rsa.setPublicKey(publicKey);
  const ciphertext = rsa.encrypt(password);
  if (typeof ciphertext !== 'string' || ciphertext.length === 0) {
    return null;
  }

  return `${ENCRYPTED_PASSWORD_PREFIX}${ciphertext}`;
}
