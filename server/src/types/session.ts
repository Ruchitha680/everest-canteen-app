export interface SessionDocument {
  uid: string;
  sessionId: string;
  createdAt: string;
  lastActiveAt: string;
  invalidatedAt: string | null;
  deviceInfo: {
    userAgent?: string;
    platform?: 'web' | 'android';
  } | null;
  email: string;
  /** FCM token of the active device — used to filter notifications so only
   *  the latest logged-in device receives them. */
  activeFcmToken?: string;
}
