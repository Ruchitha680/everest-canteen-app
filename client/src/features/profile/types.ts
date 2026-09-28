import type { Role } from '../auth/types';

export interface ProfileView {
  role: Role;
  uid?: string | null;
  initial: string;
  displayName: string;
  email: string | null;
  phoneNumber: string | null;
}

export type ProfileLoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; profile: ProfileView }
  | { status: 'refreshing'; profile: ProfileView }
  | { status: 'error'; message?: string };
