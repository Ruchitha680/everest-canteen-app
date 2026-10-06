import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

const APP_SCHEME = 'everestcanteen';




function leaveToSignIn(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    try {
      router.replace('/sign-in');
    } catch {
      
    }
    return;
  }

  const isMobile = /android|iphone|ipad|ipod/i.test(window.navigator.userAgent);
  if (isMobile) {
    
    
    window.location.href = `${APP_SCHEME}://sign-in`;
    window.setTimeout(() => window.location.assign('/sign-in'), 1500);
    return;
  }

  window.location.assign('/sign-in');
}



export default function ResetPasswordRoute() {
  useEffect(() => {
    leaveToSignIn();
  }, []);

  return <StatusBar style="dark" />;
}
