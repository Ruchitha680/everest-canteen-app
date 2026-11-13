import { Platform } from 'react-native';
import { sendSignInLinkToEmail, signOut } from 'firebase/auth';
import { getFirebaseAuth } from './firebase';
import type { SendVerificationResult } from './serviceResults';

function actionCodeSettings(email: string) {
  const base = (
    isWebPlatform()
      ? webContinueUrl()
      : Platform.OS === 'android'
        ? androidContinueUrl()
        : nativeContinueUrl()
  ).trim();
  const separator = base.includes('?') ? '&' : '?';
  return {
    url: `${base}${separator}src=verify-return&email=${encodeURIComponent(email)}`,
    handleCodeInApp: true,
  };
}

function isWebPlatform(): boolean {
  return Platform.OS === 'web';
}

function webContinueUrl(): string {
  return `${window.location.origin}/complete-profile`;
}

function nativeContinueUrl(): string {
  return 'everestcanteen://complete-profile';
}

function androidContinueUrl(): string {
  return (
    process.env.EXPO_PUBLIC_VERIFICATION_CONTINUE_URL ??
    'https://everest-canteen-71e5a.web.app/auth-action-redirect'
  );
}

export async function sendRegistrationLink(
  email: string,
): Promise<SendVerificationResult> {
  const authInstance = getFirebaseAuth();
  try {
    if (authInstance.currentUser) {
      await signOut(authInstance);
    }
    await sendSignInLinkToEmail(authInstance, email, actionCodeSettings(email));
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
