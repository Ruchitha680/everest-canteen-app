import type { Request } from 'express';

export interface StatusResponse {
  status: 'ok';
  service: string;
  timestamp: string;
  uptimeSeconds: number;
}

export type RegistrationStatus = 'unknown' | 'pending' | 'registered';

export type ApiErrorCode =
  | 'NOT_FOUND'
  | 'INTERNAL'
  | 'INVALID_EMAIL'
  | 'INVALID_DOMAIN'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'FORBIDDEN'
  | 'USER_NOT_FOUND'
  | 'EMAIL_NOT_VERIFIED'
  | 'ALREADY_COMPLETED'
  | 'ALREADY_REGISTERED'
  | 'EMAIL_ALREADY_REGISTERED'
  | 'UNAUTHORIZED'
  | 'MENU_STORE_UNAVAILABLE'
  | 'PHOTO_STORAGE_UNAVAILABLE'
  | 'ONGOING_ORDERS'
  | 'INVALID_TOKEN'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_INVALIDATED'
  | 'RATE_LIMITED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_ENCRYPTED_PASSWORD'
  | 'ACCOUNT_DISABLED'
  | 'WEAK_PASSWORD'
  | 'UNPROCESSABLE'
  | 'PAYMENT_NOT_CAPTURED';

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}

export interface AuthenticatedRequest extends Request {
  uid?: string;
  email?: string;
}
