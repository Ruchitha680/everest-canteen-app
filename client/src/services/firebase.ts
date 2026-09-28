import type { Auth } from 'firebase/auth';
import { getFirebaseAuth as getCanonicalFirebaseAuth } from './firebase/firebase';

export function getFirebaseAuth(): Auth {
  return getCanonicalFirebaseAuth();
}
