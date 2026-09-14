export type SendVerificationResult =
  | { kind: 'sent' }
  | { kind: 'emailAlreadyInUse' }
  | { kind: 'networkError' }
  | { kind: 'rateLimited' }
  | { kind: 'unknownError' };

export type ResendVerificationResult =
  | { ok: true; tempPassword: string }
  | { ok: false; retryable: true }
  | { ok: false; retryable: false; kind: 'alreadyRegistered' };

export type RegistrationSessionApiResult =
  | { ok: true; token: string }
  | {
      ok: false;
      kind: 'transient' | 'unrecoverable' | 'alreadyCompleted';
    };

export type RegistrationStatusCheck = 'unverified' | 'verified' | 'error';

export type EmailAvailabilityCheck =
  { status: 'available' } | { status: 'alreadyRegistered' };

export type SaveUserProfileResult =
  | { ok: true; retryable: false }
  | { ok: false; retryable: boolean; alreadyRegistered?: boolean };
