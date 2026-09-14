import type {
  EmailAvailabilityCheck,
  RegistrationSessionApiResult,
  RegistrationStatusCheck,
  ResendVerificationResult,
  SaveUserProfileResult,
} from './serviceResults';
import type { ResetEligibility } from '../features/auth/types';

export function apiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim();
}

export async function requestResendVerification(
  email: string,
): Promise<ResendVerificationResult> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    if (response.status === 403) {
      try {
        const body = (await response.json()) as {
          error?: { code?: unknown };
        };
        if (body.error?.code === 'ALREADY_REGISTERED') {
          return { ok: false, retryable: false, kind: 'alreadyRegistered' };
        }
      } catch {
        // Fall through to the generic failure shape.
      }
    }

    if (!response.ok) {
      return { ok: false, retryable: true };
    }

    const body = (await response.json()) as { tempPassword?: string };
    if (typeof body.tempPassword !== 'string' || body.tempPassword === '') {
      return { ok: false, retryable: true };
    }

    return { ok: true, tempPassword: body.tempPassword };
  } catch {
    return { ok: false, retryable: true };
  }
}

export async function requestRegistrationSession(
  email: string,
): Promise<RegistrationSessionApiResult> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(
      `${baseUrl}/api/v1/auth/registration-session`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      },
    );

    if (!response.ok) {
      let kind: 'transient' | 'unrecoverable' | 'alreadyCompleted' =
        'transient';
      if (response.status === 404 || response.status === 409) {
        kind = 'unrecoverable';
        // A completed account already owns this email — surface it as a
        // distinct outcome so the UI can explain the duplicate instead of
        // hinting at a generic verification problem.
        try {
          const body = (await response.json()) as {
            error?: { code?: unknown };
          };
          if (body.error?.code === 'ALREADY_COMPLETED') {
            kind = 'alreadyCompleted';
          }
        } catch {
          // Body unreadable — keep the unrecoverable classification.
        }
      }
      return { ok: false, kind };
    }

    const body = (await response.json()) as { token?: unknown };
    if (typeof body.token !== 'string' || body.token === '') {
      return { ok: false, kind: 'transient' };
    }

    return { ok: true, token: body.token };
  } catch {
    return { ok: false, kind: 'transient' };
  }
}

export async function checkRegistrationStatus(
  email: string,
): Promise<RegistrationStatusCheck> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(
      `${baseUrl}/api/v1/auth/registration-status?email=${encodeURIComponent(email)}`,
    );

    if (!response.ok) {
      return 'error';
    }

    const body = (await response.json()) as { status?: unknown };
    switch (body.status) {
      case 'registered':
        return 'verified';
      case 'unknown':
      case 'pending':
        return 'unverified';
      default:
        return 'error';
    }
  } catch {
    return 'error';
  }
}

// Password-reset eligibility needs the raw three-way answer so an
// unregistered address can be told apart from a pending one (spec FR-008).
// checkRegistrationStatus deliberately collapses those; keep it untouched.
export async function fetchResetEligibility(
  email: string,
): Promise<ResetEligibility> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(
      `${baseUrl}/api/v1/auth/registration-status?email=${encodeURIComponent(email)}`,
    );

    if (!response.ok) {
      return 'error';
    }

    const body = (await response.json()) as { status?: unknown };
    switch (body.status) {
      case 'registered':
      case 'pending':
      case 'unknown':
        return body.status;
      default:
        return 'error';
    }
  } catch {
    return 'error';
  }
}

// Registration entry-point guard: combines two independent signals so that
// any definitively-taken email is blocked at the verify screen before a link
// is sent or any account is provisioned.
//
//  1. A completed Firestore `users` profile always means "fully registered."
//  2. A verified Firebase Auth account (regardless of Firestore) already
//     owns the email — re-registering would silently sign into that account.
//
// Both lookups run server-side (Firestore rules deny direct client reads;
// Auth existence is only available via Admin SDK). Only when *both* are
// inconclusive do we return 'available' so registration can proceed.
export async function checkEmailAvailability(
  email: string,
): Promise<EmailAvailabilityCheck> {
  const normalized = email.toLowerCase();

  // Signal 1: completed profile doc (the strongest / most common block).
  const profileExists = await fetchProfileExists(normalized);
  if (profileExists === true) {
    return { status: 'alreadyRegistered' };
  }

  // Signal 2: verified Auth account without a profile doc, or when the
  // profile lookup was inconclusive. Both 'registered' and 'pending' from
  // the status endpoint indicate an Auth record exists; only 'registered'
  // (emailVerified) blocks re-registration — 'pending' is a legitimate
  // mid-flow state the user may need to resume.
  const authStatus = await fetchResetEligibility(normalized);
  if (authStatus === 'registered') {
    return { status: 'alreadyRegistered' };
  }

  return { status: 'available' };
}

async function fetchProfileExists(email: string): Promise<boolean | null> {
  const baseUrl = apiBaseUrl();
  try {
    const response = await fetch(
      `${baseUrl}/api/v1/users/exists?email=${encodeURIComponent(email)}`,
    );
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as { exists?: unknown };
    return typeof body.exists === 'boolean' ? body.exists : null;
  } catch {
    return null;
  }
}

export async function saveUserProfile(input: {
  idToken: string;
  fullName: string;
  phoneNumber: string;
}): Promise<SaveUserProfileResult> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/users/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken: input.idToken,
        fullName: input.fullName,
        phoneNumber: input.phoneNumber,
      }),
    });

    if (response.ok) {
      return { ok: true, retryable: false };
    }

    if (response.status === 409) {
      try {
        const body = (await response.json()) as {
          error?: { code?: unknown };
        };
        if (body.error?.code === 'EMAIL_ALREADY_REGISTERED') {
          return { ok: false, retryable: false, alreadyRegistered: true };
        }
      } catch {
        // Fall through to the generic failure shape.
      }
    }

    return { ok: false, retryable: response.status >= 500 };
  } catch {
    return { ok: false, retryable: true };
  }
}
