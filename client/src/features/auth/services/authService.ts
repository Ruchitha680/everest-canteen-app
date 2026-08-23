import type { Role, SignInResult } from '../types';

export const SIGN_IN_LATENCY_MS = 500;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_USER_DOMAIN = '@everest.engineering';

function chefEmail(): string {
  return (process.env.EXPO_PUBLIC_CHEF_EMAIL ?? '').trim().toLowerCase();
}

function chefPassword(): string {
  return process.env.EXPO_PUBLIC_CHEF_PASSWORD ?? '';
}

function userDomain(): string {
  return (process.env.EXPO_PUBLIC_USER_DOMAIN ?? DEFAULT_USER_DOMAIN)
    .trim()
    .toLowerCase();
}

export function validateEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function matchesChefCredentials(
  email: string,
  password: string,
): boolean {
  return (
    email.trim().toLowerCase() === chefEmail() &&
    password.trim() === chefPassword()
  );
}

export function isUserEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(userDomain());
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
  if (!validateEmail(trimmedEmail)) {
    return { ok: false, error: 'emailInvalid' };
  }

  await delay(SIGN_IN_LATENCY_MS);

  // TEMPORARY STUB (product decision): every organizational email is a User
  // and ANY password is accepted — including an empty one. Replace with real
  // authentication when the backend lands.
  if (isUserEmail(trimmedEmail)) {
    return { ok: true, role: 'user' as Role };
  }

  if (trimmedEmail.toLowerCase() === chefEmail()) {
    if (password.trim().length === 0) {
      return { ok: false, error: 'passwordRequired' };
    }
    return matchesChefCredentials(trimmedEmail, password)
      ? { ok: true, role: 'chef' as Role }
      : { ok: false, error: 'invalidCredentials' };
  }

  return { ok: false, error: 'organizationOnly' };
}
