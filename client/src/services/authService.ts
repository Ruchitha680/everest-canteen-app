import {
  createUserWithEmailAndPassword,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { getFirebaseAuth } from './firebase';
import type { SendVerificationResult } from './serviceResults';

function generateUnusablePassword(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// The marker survives Firebase's hosted round-trip (empirically verified),
// giving the app an unambiguous "user returned from the email link" signal.
function actionCodeSettings() {
  const base = (
    process.env.EXPO_PUBLIC_VERIFICATION_CONTINUE_URL ?? defaultContinueUrl()
  ).trim();
  return {
    url: `${base}${base.includes('?') ? '&' : '?'}src=verify-return`,
    handleCodeInApp: true,
  };
}

// Web must return to whichever origin requested the link: the claimed-email
// handoff lives in origin-scoped storage, so a hardcoded port breaks any
// non-default bundler port and would strand the user on the verify screen.
// Probed off `window` rather than Platform.OS because the Expo compiler
// resolves the latter statically per bundle.
function isWebPlatform(): boolean {
  return typeof window !== 'undefined';
}

function defaultContinueUrl(): string {
  if (isWebPlatform()) {
    return `${window.location.origin}/screen/verify`;
  }
  return 'http://localhost:8081/screen/verify';
}

export async function sendRegistrationLink(
  email: string,
): Promise<SendVerificationResult> {
  const authInstance = getFirebaseAuth();
  try {
    if (authInstance.currentUser) {
      await signOut(authInstance);
    }
    await sendSignInLinkToEmail(authInstance, email, actionCodeSettings());
    return { kind: 'sent' };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    switch (code) {
      case 'auth/network-request-failed':
        return { kind: 'networkError' };
      case 'auth/too-many-requests':
        return { kind: 'rateLimited' };
      default:
        return { kind: 'unknownError' };
    }
  }
}

export async function createAccountAndSendVerification(
  email: string,
): Promise<SendVerificationResult> {
  const authInstance = getFirebaseAuth();
  try {
    if (authInstance.currentUser) {
      await signOut(authInstance);
    }
    await createUserWithEmailAndPassword(
      authInstance,
      email,
      generateUnusablePassword(),
    );
    await sendSignInLinkToEmail(authInstance, email, actionCodeSettings());
    return { kind: 'sent' };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    switch (code) {
      case 'auth/email-already-in-use':
        return { kind: 'emailAlreadyInUse' };
      case 'auth/network-request-failed':
        return { kind: 'networkError' };
      case 'auth/too-many-requests':
        return { kind: 'rateLimited' };
      default:
        return { kind: 'unknownError' };
    }
  } finally {
    await signOut(authInstance).catch(() => undefined);
  }
}

export async function resendVerificationEmail(
  email: string,
  tempPassword: string,
): Promise<SendVerificationResult> {
  const authInstance = getFirebaseAuth();
  try {
    await signInWithEmailAndPassword(authInstance, email, tempPassword);
    await sendSignInLinkToEmail(authInstance, email, actionCodeSettings());
    return { kind: 'sent' };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/too-many-requests') {
      return { kind: 'rateLimited' };
    }
    return { kind: 'unknownError' };
  } finally {
    await signOut(authInstance).catch(() => undefined);
  }
}
