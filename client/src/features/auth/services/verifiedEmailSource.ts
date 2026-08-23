import type { VerifiedEmailSource } from '../types';

const TEMPORARY_VERIFIED_EMAIL = 'verified.user@example.com';

export function createStaticVerifiedEmailSource(
  email: string = TEMPORARY_VERIFIED_EMAIL,
): VerifiedEmailSource {
  return {
    getVerifiedEmail: async () => email,
  };
}

export const staticVerifiedEmailSource = createStaticVerifiedEmailSource();
