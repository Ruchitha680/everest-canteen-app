import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

const APP_SCHEME = 'everestcanteen';

// Firebase's hosted page collects the new password (single prompt) and then
// redirects here. On a phone this page must hand control back to the native
// app; on desktop it simply bounces to the in-browser sign-in screen.
function leaveToSignIn(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    try {
      router.replace('/sign-in');
    } catch {
      // ignore: native router unavailable
    }
    return;
  }

  const isMobile = /android|iphone|ipad|ipod/i.test(window.navigator.userAgent);
  if (isMobile) {
    // Deep-link into the app's login screen, falling back to the browser
    // sign-in page when the app is missing or the OS blocks auto-navigation.
    window.location.href = `${APP_SCHEME}://sign-in`;
    window.setTimeout(() => window.location.assign('/sign-in'), 1500);
    return;
  }

  window.location.assign('/sign-in');
}

// This screen exists only to hand the user straight to the login screen;
// there is deliberately nothing to fill in.
export default function ResetPasswordRoute() {
  useEffect(() => {
    leaveToSignIn();
  }, []);

  return <StatusBar style="dark" />;
}
