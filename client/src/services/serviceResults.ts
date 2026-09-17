export type SendVerificationResult =
  | { kind: 'sent' }
  | { kind: 'networkError' }
  | { kind: 'rateLimited' }
  | { kind: 'unknownError' };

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

export type PasswordLoginError =
  | 'invalidCredentials'
  | 'userDisabled'
  | 'rateLimited'
  | 'networkError'
  | 'unexpectedResponse';

export type PasswordLoginResult =
  | { ok: true; token: string }
  | { ok: false; error: PasswordLoginError; retryable: boolean };

export type PasswordSetError =
  | 'weakPassword'
  | 'invalidEncryptedPassword'
  | 'unauthorized'
  | 'rateLimited'
  | 'networkError'
  | 'unexpectedResponse';

export type PasswordSetResult =
  { ok: true } | { ok: false; error: PasswordSetError; retryable: boolean };
