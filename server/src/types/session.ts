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
