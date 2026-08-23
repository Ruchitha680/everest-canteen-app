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
  'NOT_FOUND' | 'INTERNAL' | 'INVALID_EMAIL' | 'INVALID_DOMAIN';

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}
