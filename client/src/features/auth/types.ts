export type Role = 'user' | 'chef';

/**
 * Why the last signed-in session ended. Drives the Sign-In screen notice:
 * `'expired'` shows the generic expiry notice, `'invalidated'` shows the
 * device-conflict notice (the session was ended by a login elsewhere),
 * `'signedOut'` lands silently, `null` means no session end observed yet.
 */
export type SessionEndReason = 'expired' | 'invalidated' | 'signedOut' | null;

export type ValidationError =
  | 'emailRequired'
  | 'passwordRequired'
  | 'emailInvalid'
  | 'invalidCredentials'
  | 'organizationOnly'
  | 'accountNotFound'
  | 'tooManyRequests'
  | 'userDisabled'
  | 'networkError'
  | 'unexpectedError';

export type SignInResult =
  | { ok: true; role: Role; sessionPersisted: boolean; sessionId: string }
  | { ok: false; error: ValidationError }
  | {
      ok: true;
      role: Role;
      sessionPersisted: boolean;
      sessionConflict: true;
      conflictInfo: SessionConflictInfo;
    };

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

export type SessionCheckStatus = 'registered' | 'conflict';

export type SessionCheckResult =
  | { ok: true; status: 'registered'; sessionId: string }
  | {
      ok: true;
      status: 'conflict';
      sessionId: string;
      existingSession: {
        sessionId: string;
        createdAt: string;
        lastActiveAt: string;
      };
    }
  | { ok: false; error: ValidationError };

export type SessionInvalidationResult =
  { ok: true; sessionId: string } | { ok: false; error: ValidationError };

export type SessionStatus = 'active' | 'invalidated' | 'none';

export type SessionStatusResult =
  | { ok: true; status: SessionStatus; sessionId?: string }
  | { ok: false; error: ValidationError };

export interface SessionConflictInfo {
  sessionId: string;
  createdAt: string;
  lastActiveAt: string;
}
