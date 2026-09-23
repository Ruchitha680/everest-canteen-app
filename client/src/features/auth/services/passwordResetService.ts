import { sendPasswordResetEmail, type Auth } from 'firebase/auth';
import { getFirebaseAuth } from '../../../services/firebase';
import {
  apiBaseUrl,
  fetchResetEligibility,
} from '../../../services/registrationApi';
import type { ForgotPasswordFailureKind } from '../types';

export type RequestResetResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      reason: ForgotPasswordFailureKind;
    };

function actionCodeSettings() {
  const base = (
    process.env.EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL ?? ''
  ).trim();
  if (!base) {
    throw new Error(
      'EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL is not set; a deployed origin is required for password reset.',
    );
  }
  // Let Firebase's hosted page collect the new password (single prompt),
  // then redirect back to the continue URL, which bounces to sign-in.
  return {
    url: base,
    handleCodeInApp: false as const,
  };
}

function firebaseErrorCode(error: unknown): string | undefined {
  return (error as { code?: string })?.code;
}

/**
 * Tells the server a password reset was requested so it can invalidate the
 * account's active session and revoke its refresh token before the reset
 * email is even sent. Best-effort: a failure never blocks the reset email.
 */
async function invalidateActiveSession(email: string): Promise<void> {
  try {
    await fetch(`${apiBaseUrl()}/api/v1/auth/password-reset-invalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
  } catch {
    // The server enforces invalidation on its side as soon as the request
    // lands; a client network failure must not stop the reset email.
  }
}

export async function requestPasswordReset(
  rawEmail: string,
): Promise<RequestResetResult> {
  const email = rawEmail.trim();
  const auth: Auth = getFirebaseAuth();

  const eligibility = await fetchResetEligibility(email);
  if (eligibility === 'unknown') {
    return { ok: false, reason: 'noAccount' };
  }
  if (eligibility === 'error') {
    return { ok: false, reason: 'transient' };
  }

  await invalidateActiveSession(email);

  try {
    await sendPasswordResetEmail(auth, email, actionCodeSettings());
    return { ok: true };
  } catch (error) {
    const code = firebaseErrorCode(error);
    if (code === 'auth/user-not-found') {
      return { ok: false, reason: 'noAccount' };
    }
    return { ok: false, reason: 'transient' };
  }
}
