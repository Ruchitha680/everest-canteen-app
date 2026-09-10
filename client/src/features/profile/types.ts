import type { Role } from '../auth/types';

export interface ProfileView {
  role: Role;
  /** Firestore uid when the account exists server-side; enables editing. */
  uid?: string | null;
  initial: string;
  displayName: string;
  /** Resolved identity email; null when no signed-in identity is available. */
  email: string | null;
  phoneNumber: string | null;
}

export type ProfileLoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; profile: ProfileView }
  | { status: 'refreshing'; profile: ProfileView }
  | { status: 'error'; message?: string };
