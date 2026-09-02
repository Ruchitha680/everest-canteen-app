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

export type SessionStatus = 'active' | 'invalidated' | 'none';

export interface CheckSessionRequest {
  sessionId: string;
  deviceInfo?: {
    userAgent?: string;
    platform?: 'web' | 'android';
  };
}

export interface CheckSessionResponse {
  status: 'registered' | 'conflict';
  sessionId: string;
  createdAt: string;
  existingSession?: {
    sessionId: string;
    createdAt: string;
    lastActiveAt: string;
  };
}

export interface InvalidateSessionRequest {
  sessionId: string;
}

export interface InvalidateSessionResponse {
  status: 'invalidated';
  sessionId: string;
  invalidatedAt: string;
}

export interface LogoutSessionResponse {
  status: 'logged_out';
  sessionId: string;
  invalidatedAt: string;
}

export interface SessionStatusResponse {
  status: SessionStatus;
  sessionId?: string;
  createdAt?: string;
  lastActiveAt?: string;
  invalidatedAt?: string;
}

export interface HeartbeatResponse {
  status: 'active';
  lastActiveAt: string;
}

export interface UpdateSessionFcmTokenRequest {
  fcmToken: string;
}

export interface UpdateSessionFcmTokenResponse {
  status: 'updated';
  fcmToken: string;
}
