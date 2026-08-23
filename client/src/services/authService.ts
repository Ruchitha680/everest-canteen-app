import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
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

function actionCodeSettings() {
  return {
    url: (
      process.env.EXPO_PUBLIC_VERIFICATION_CONTINUE_URL ??
      'http://localhost:8081/screen/verify'
    ).trim(),
    handleCodeInApp: false,
  };
}

export async function createAccountAndSendVerification(
  email: string,
): Promise<SendVerificationResult> {
  const authInstance = getFirebaseAuth();
  try {
    if (authInstance.currentUser) {
      await signOut(authInstance);
    }
    const credential = await createUserWithEmailAndPassword(
      authInstance,
      email,
      generateUnusablePassword(),
    );
    await sendEmailVerification(credential.user, actionCodeSettings());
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
    const credential = await signInWithEmailAndPassword(
      authInstance,
      email,
      tempPassword,
    );
    await sendEmailVerification(credential.user, actionCodeSettings());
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
