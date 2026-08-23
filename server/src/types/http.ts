import type { Request } from 'express';

export interface StatusResponse {
  status: 'ok';
  service: string;
  timestamp: string;
  uptimeSeconds: number;
}

export type RegistrationStatus = 'unknown' | 'pending' | 'registered';

export interface RegistrationStatusResponse {
  status: RegistrationStatus;
}

export type ApiErrorCode =
  | 'NOT_FOUND'
  | 'INTERNAL'
  | 'INVALID_EMAIL'
  | 'INVALID_DOMAIN'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'USER_NOT_FOUND'
  | 'EMAIL_NOT_VERIFIED'
  | 'ALREADY_COMPLETED'
  | 'UNAUTHORIZED';

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}

/** Request enriched by requireAuth once the ID token is verified. */
export interface AuthenticatedRequest extends Request {
  uid?: string;
}
