import type { Auth } from 'firebase/auth';

// Legacy entry point kept for compatibility. It MUST NOT create its own Auth
// instance: a plain getAuth(app) call skips the AsyncStorage (native) or
// browserLocalPersistence (web) setup done in `services/firebase/firebase.ts`,
// which would leave the session in memory only and silently log the user out on
// every reload/restart. All auth consumers share the single initialized Auth.
import { getFirebaseAuth as getCanonicalFirebaseAuth } from './firebase/firebase';

export function getFirebaseAuth(): Auth {
  return getCanonicalFirebaseAuth();
}
