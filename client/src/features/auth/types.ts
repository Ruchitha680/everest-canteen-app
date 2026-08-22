export type Role = 'user' | 'chef';

export type ValidationError =
  | 'emailRequired'
  | 'passwordRequired'
  | 'emailInvalid'
  | 'invalidCredentials'
  | 'organizationOnly';

export type SignInResult =
  { ok: true; role: Role } | { ok: false; error: ValidationError };

export function isRole(value: unknown): value is Role {
  return value === 'user' || value === 'chef';
}
