export type Role = 'user' | 'chef';

export type ValidationError =
  | 'emailRequired'
  | 'passwordRequired'
  | 'emailInvalid'
  | 'invalidCredentials'
  | 'organizationOnly'
  | 'accountNotFound'
  | 'tooManyRequests'
  | 'userDisabled'
  | 'unexpectedError';

export type SignInResult =
  { ok: true; role: Role } | { ok: false; error: ValidationError };

export function isRole(value: unknown): value is Role {
  return value === 'user' || value === 'chef';
}

export interface VerifiedEmailSource {
  getVerifiedEmail(): Promise<string | null>;
}

export type DetectionState =
  | 'idle'
  | 'verified'
  | 'transientError'
  | 'unrecoverable'
  | 'alreadyRegistered';

export type RegistrationSessionResult =
  | { ok: true }
  | { ok: false; kind: 'transient' | 'unrecoverable' | 'alreadyCompleted' };

export interface VerificationLandingParameters {
  mode?: string;
  oobCode?: string;
}

export interface ProfileCompletionPayload {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export type CompleteAccount = (
  payload: ProfileCompletionPayload,
) => Promise<void>;

export class ProfileCompletionError extends Error {
  kind: 'link' | 'save';

  constructor(kind: 'link' | 'save', message: string) {
    super(message);
    this.name = 'ProfileCompletionError';
    this.kind = kind;
  }
}

export type ForgotPasswordFailureKind = 'noAccount' | 'transient';

export type ForgotPasswordState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'failed'; reason: ForgotPasswordFailureKind };

export type ResetEligibility = 'pending' | 'registered' | 'unknown' | 'error';
