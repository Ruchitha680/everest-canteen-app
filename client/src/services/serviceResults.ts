export type SendVerificationResult =
  | { kind: 'sent' }
  | { kind: 'emailAlreadyInUse' }
  | { kind: 'networkError' }
  | { kind: 'rateLimited' }
  | { kind: 'unknownError' };

export type ResendVerificationResult =
  { ok: true; tempPassword: string } | { ok: false; retryable: true };
