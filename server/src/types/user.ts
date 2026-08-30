import type { NotificationTokenRecord } from './notification';

/**
 * A member account document in the `users` collection. The identity fields
 * are optional because documents are written progressively across flows
 * (profile save, role promotion, unified push registration) and legacy
 * documents may predate the unified store.
 */
export interface UserDocument {
  /** Firebase Auth uid (Firestore document id). */
  id?: string;
  /** Legacy display handle; the profile flow writes `fullName` instead. */
  username?: string;
  email?: string;
  phoneNumber?: string;
  /** Display name set by the profile flow. */
  fullName?: string;
  role?: 'user' | 'chef';
  createdAt?: string;
  updatedAt?: string;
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
