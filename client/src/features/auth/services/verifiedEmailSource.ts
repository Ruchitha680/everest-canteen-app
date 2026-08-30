import type { VerifiedEmailSource } from '../types';

const TEMPORARY_VERIFIED_EMAIL = 'verified.user@example.com';
const PENDING_REGISTRATION_EMAIL_KEY = 'everest.pendingRegistrationEmail';
const UNVERIFIED_OBSERVATION_KEY = 'everest.unverifiedObservation';

export function createStaticVerifiedEmailSource(
  email: string = TEMPORARY_VERIFIED_EMAIL,
): VerifiedEmailSource {
  return {
    getVerifiedEmail: async () => email,
  };
}

export const staticVerifiedEmailSource = createStaticVerifiedEmailSource();

let sessionVerifiedEmail: string | null = null;

export function createSessionVerifiedEmailSource(): VerifiedEmailSource {
  return {
    getVerifiedEmail: async () => sessionVerifiedEmail,
  };
}

export const sessionVerifiedEmailSource = createSessionVerifiedEmailSource();

export function setVerifiedEmail(email: string): void {
  sessionVerifiedEmail = email.trim();
}

export function clearVerifiedEmail(): void {
  sessionVerifiedEmail = null;
}

// Resolves the claimed identity for the deferred-registration flow: the
// in-memory value set when the emailed link landed, falling back to the
// remembered registration email (covers a fresh tab opening the link).
export const deferredVerifiedEmailSource: VerifiedEmailSource = {
  getVerifiedEmail: async () =>
    sessionVerifiedEmail ?? peekPendingRegistrationEmail(),
};

let pendingRegistrationEmail: string | null = null;

function readStoredPendingRegistrationEmail(): string | null {
  try {
    return (
      globalThis.localStorage?.getItem(PENDING_REGISTRATION_EMAIL_KEY) ?? null
    );
  } catch {
    return null;
  }
}

function writeStoredPendingRegistrationEmail(value: string | null): void {
  try {
    if (value === null) {
      globalThis.localStorage?.removeItem(PENDING_REGISTRATION_EMAIL_KEY);
    } else {
      globalThis.localStorage?.setItem(PENDING_REGISTRATION_EMAIL_KEY, value);
    }
  } catch {
    // Storage unavailable (private mode, SSR) — memory layer still works.
  }
}

export function rememberPendingRegistrationEmail(email: string): void {
  const trimmed = email.trim();
  pendingRegistrationEmail = trimmed;
  writeStoredPendingRegistrationEmail(trimmed);
}

export function peekPendingRegistrationEmail(): string | null {
  if (pendingRegistrationEmail === null) {
    pendingRegistrationEmail = readStoredPendingRegistrationEmail();
  }
  return pendingRegistrationEmail;
}

export function consumePendingRegistrationEmail(): string | null {
  const email = peekPendingRegistrationEmail();
  pendingRegistrationEmail = null;
  writeStoredPendingRegistrationEmail(null);
  return email;
}

export function clearPendingRegistrationEmail(): void {
  pendingRegistrationEmail = null;
  writeStoredPendingRegistrationEmail(null);
  unverifiedObserved = false;
  writeStoredUnverifiedObservation(false);
}

const PENDING_AUTH_LINK_KEY = 'everest.pendingAuthLink';

let pendingAuthLink: string | null = null;

function readStoredPendingAuthLink(): string | null {
  try {
    return globalThis.localStorage?.getItem(PENDING_AUTH_LINK_KEY) ?? null;
  } catch {
    return null;
  }
}

function writeStoredPendingAuthLink(value: string | null): void {
  try {
    if (value === null) {
      globalThis.localStorage?.removeItem(PENDING_AUTH_LINK_KEY);
    } else {
      globalThis.localStorage?.setItem(PENDING_AUTH_LINK_KEY, value);
    }
  } catch {
    // Storage unavailable (private mode, SSR) — memory layer still works.
  }
}

export function rememberPendingAuthLink(linkUrl: string): void {
  pendingAuthLink = linkUrl;
  writeStoredPendingAuthLink(linkUrl);
}

export function peekPendingAuthLink(): string | null {
  if (pendingAuthLink === null) {
    pendingAuthLink = readStoredPendingAuthLink();
  }
  return pendingAuthLink;
}

export function consumePendingAuthLink(): string | null {
  const link = peekPendingAuthLink();
  pendingAuthLink = null;
  writeStoredPendingAuthLink(null);
  return link;
}

export function clearPendingAuthLink(): void {
  pendingAuthLink = null;
  writeStoredPendingAuthLink(null);
}

let unverifiedObserved = false;

function readStoredUnverifiedObservation(): boolean {
  try {
    return globalThis.localStorage?.getItem(UNVERIFIED_OBSERVATION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredUnverifiedObservation(value: boolean): void {
  try {
    if (value) {
      globalThis.localStorage?.setItem(UNVERIFIED_OBSERVATION_KEY, '1');
    } else {
      globalThis.localStorage?.removeItem(UNVERIFIED_OBSERVATION_KEY);
    }
  } catch {
    // Storage unavailable (private mode, SSR) — memory layer still works.
  }
}

export function markUnverifiedObservation(): void {
  unverifiedObserved = true;
  writeStoredUnverifiedObservation(true);
}

export function hasObservedUnverified(): boolean {
  if (!unverifiedObserved) {
    unverifiedObserved = readStoredUnverifiedObservation();
  }
  return unverifiedObserved;
}
