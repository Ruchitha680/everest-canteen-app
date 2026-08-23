export type SendVerificationResult =
  | { kind: 'sent' }
  | { kind: 'emailAlreadyInUse' }
  | { kind: 'networkError' }
  | { kind: 'rateLimited' }
  | { kind: 'unknownError' };

export type ResendVerificationResult =
  { ok: true; tempPassword: string } | { ok: false; retryable: true };

export type RegistrationSessionApiResult =
  | { ok: true; token: string }
  | { ok: false; kind: 'transient' | 'unrecoverable' };

export type RegistrationStatusCheck = 'unverified' | 'verified' | 'error';
