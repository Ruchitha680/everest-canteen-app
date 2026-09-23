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
  activeFcmToken?: string;
}
