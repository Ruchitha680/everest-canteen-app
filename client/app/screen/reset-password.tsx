import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Firebase's hosted page collects the new password (single prompt) and then
// redirects here. This screen exists only to hand the user straight to the
// login screen; there is deliberately nothing to fill in.
export default function ResetPasswordRoute() {
  useEffect(() => {
    try {
      router.replace('/sign-in');
    } catch {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.assign('/sign-in');
      }
    }
  }, []);

  return <StatusBar style="dark" />;
}
