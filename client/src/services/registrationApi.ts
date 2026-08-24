import type {
  RegistrationSessionApiResult,
  RegistrationStatusCheck,
  ResendVerificationResult,
} from './serviceResults';
import { readEnvString } from '../utils/env';
import type { ResetEligibility } from '../features/auth/types';

const DEFAULT_API_BASE_URL = 'http://localhost:3000';

export function apiBaseUrl(): string {
  return (
    readEnvString('EXPO_PUBLIC_API_BASE_URL') ?? DEFAULT_API_BASE_URL
  ).trim();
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
      const unrecoverable = response.status === 404 || response.status === 409;
      return { ok: false, kind: unrecoverable ? 'unrecoverable' : 'transient' };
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

export async function saveUserProfile(input: {
  idToken: string;
  fullName: string;
  phoneNumber: string;
}): Promise<{ ok: boolean; retryable: boolean }> {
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

    return { ok: false, retryable: response.status >= 500 };
  } catch {
    return { ok: false, retryable: true };
  }
}
