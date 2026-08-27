import { Platform } from 'react-native';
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
    isWebPlatform()
      ? webContinueUrl()
      : (process.env.EXPO_PUBLIC_VERIFICATION_CONTINUE_URL ??
        nativeContinueUrl())
  ).trim();
  return {
    url: `${base}${base.includes('?') ? '&' : '?'}src=verify-return`,
    handleCodeInApp: true,
  };
}

// Reads react-native Platform.OS rather than probing `window`, because the
// standalone Android app still defines a truthy `window` global — probing it
// misclassifies native as web and points the email-link continue URL at the
// localhost web origin, which Android cannot resolve (it has no App Links
// entry) so the link opens in the browser instead of the app.
function isWebPlatform(): boolean {
  return Platform.OS === 'web';
}

// Web lands directly on the Complete Profile screen. It must return to
// whichever origin requested the link: the claimed-email handoff lives in
// origin-scoped storage, so pointing at a fixed domain (e.g. the production
// bridge) would strand a local dev build — the email stored on localhost
// would not be found on web.app. Origin-relative keeps every environment
// self-consistent. Expo Router already parses mode/oobCode from the query on
// a fresh load, so no bridge page is needed here.
function webContinueUrl(): string {
  return `${window.location.origin}/complete-profile`;
}

// Native deep links into the app via the hosted bridge page. The env var
// points at the deployed bridge (everest-canteen-71e5a.web.app/
// auth-action-redirect), which redirects to the everestcanteen:// scheme.
// The custom-scheme value is only a dev fallback when the env var is absent.
function nativeContinueUrl(): string {
  return 'everestcanteen://complete-profile';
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
