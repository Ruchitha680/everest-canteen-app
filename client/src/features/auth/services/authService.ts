import type { Role, SignInResult } from '../types';

export const SIGN_IN_LATENCY_MS = 500;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USER_EMAIL_SUFFIX = '@everest.engineering';

export function validateEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function determineRole(email: string): Role {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith(USER_EMAIL_SUFFIX) ? 'user' : 'chef';
}

function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function signIn(
  email: string,
  password: string,
): Promise<SignInResult> {
  const trimmedEmail = email.trim();

  if (trimmedEmail.length === 0) {
    return { ok: false, error: 'emailRequired' };
  }
  if (password.trim().length === 0) {
    return { ok: false, error: 'passwordRequired' };
  }
  if (!validateEmail(trimmedEmail)) {
    return { ok: false, error: 'emailInvalid' };
  }

  await delay(SIGN_IN_LATENCY_MS);
  return { ok: true, role: determineRole(trimmedEmail) };
}
