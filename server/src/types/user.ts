import type { NotificationTokenRecord } from './notification';

export interface RegisterUserRequest {
  username: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  phoneNumber: string;
  role: 'user';
  createdAt: string;
  updatedAt: string;
}

export interface UserCredential {
  salt: string;
  hash: string;
}

export interface StoredUser extends UserRecord {
  credential: UserCredential;
}

export interface UserDocument extends UserRecord {
  /**
   * Unified push destinations (spec 012 — real OS push). Web browser FCM
   * tokens and Expo-push-service tokens share this single array, distinguished
   * by `kind`; the backend fans out to every registered token.
   */
  notificationTokens?: NotificationTokenRecord[];
  /** Legacy string-only FCM tokens (pre unified-store); still read on lookup. */
  fcmTokens?: string[];
  notificationsEnabled?: boolean;
}
