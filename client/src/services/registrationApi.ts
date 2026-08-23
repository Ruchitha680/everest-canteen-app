import type { ResendVerificationResult } from './serviceResults';

const DEFAULT_API_BASE_URL = 'http://localhost:3000';

export function apiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL).trim();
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
