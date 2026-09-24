import type {
  EmailAvailabilityCheck,
  RegistrationSessionApiResult,
  RegistrationStatusCheck,
  SaveUserProfileResult,
} from './serviceResults';
import type { ResetEligibility } from '../features/auth/types';

export function apiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim();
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
        cache: 'no-store',
        body: JSON.stringify({ email }),
      },
    );

    if (!response.ok) {
      let kind: 'transient' | 'unrecoverable' | 'alreadyCompleted' =
        'transient';
      if (response.status === 404 || response.status === 409) {
        kind = 'unrecoverable';
        try {
          const body = (await response.json()) as {
            error?: { code?: unknown };
          };
          if (body.error?.code === 'ALREADY_COMPLETED') {
            kind = 'alreadyCompleted';
          }
        } catch {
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
      { cache: 'no-store' },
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

export async function fetchResetEligibility(
  email: string,
): Promise<ResetEligibility> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(
      `${baseUrl}/api/v1/auth/registration-status?email=${encodeURIComponent(email)}`,
      { cache: 'no-store' },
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

export async function checkEmailAvailability(
  email: string,
): Promise<EmailAvailabilityCheck> {
  const normalized = email.toLowerCase();

  const profileExists = await fetchProfileExists(normalized);
  if (profileExists === true) {
    return { status: 'alreadyRegistered' };
  }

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
      { cache: 'no-store' },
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
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.idToken}`,
      },
      body: JSON.stringify({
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
      } catch {}
    }

    return { ok: false, retryable: response.status >= 500 };
  } catch {
    return { ok: false, retryable: true };
  }
}
