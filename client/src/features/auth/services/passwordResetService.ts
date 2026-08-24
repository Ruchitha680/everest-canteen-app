import { sendPasswordResetEmail, type Auth } from 'firebase/auth';
import { getFirebaseAuth } from '../../../services/firebase';
import { fetchResetEligibility } from '../../../services/registrationApi';
import type { ForgotPasswordFailureKind } from '../types';

export type RequestResetResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      reason: ForgotPasswordFailureKind;
    };

function isWebPlatform(): boolean {
  return typeof window !== 'undefined';
}

function defaultContinueUrl(): string {
  if (isWebPlatform()) {
    return `${window.location.origin}/screen/reset-password`;
  }
  return 'http://localhost:8081/screen/reset-password';
}

function actionCodeSettings() {
  const base = (
    process.env.EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL ?? defaultContinueUrl()
  ).trim();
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
