import { ProfileValidationError } from '../services/userProfileService';
import {
  assertValidProfileEdits,
  isAcceptedEmail,
  validatePersonName,
} from './validators';

describe('isAcceptedEmail', () => {
  const ORIGINAL_ENV = { ...process.env };
  const opts = { everestEmailDomain: 'everest.engineering' };

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('accepts an everest.engineering email case-insensitively', () => {
    expect(isAcceptedEmail('USER@EVEREST.Engineering', opts)).toBe(true);
  });

  it('accepts the configured chef email even on a foreign domain', () => {
    process.env.CHEF_EMAIL = 'everestadmin007@gmail.com';
    expect(isAcceptedEmail('EverestAdmin007@Gmail.com', opts)).toBe(true);
  });

  it('rejects a foreign domain that is not the chef email', () => {
    process.env.CHEF_EMAIL = 'everestadmin007@gmail.com';
    expect(isAcceptedEmail('bob@gmail.com', opts)).toBe(false);
  });

  it('does not special-case a chef email when none is configured', () => {
    delete process.env.CHEF_EMAIL;
    expect(isAcceptedEmail('everestadmin007@gmail.com', opts)).toBe(false);
  });
});

describe('validatePersonName', () => {
  it.each([
    ['Divya', 'single word'],
    ['Divya Swarupa', 'multi word'],
    ['  Ravi Kumar  ', 'surrounding whitespace is trimmed'],
    ['Divya ', 'trailing space is trimmed before checking'],
  ])('accepts %s (%s)', (name) => {
    expect(validatePersonName(name)).toBeNull();
  });

  it.each([
    ['', 'empty'],
    ['   ', 'whitespace only'],
    ['Divya123', 'digits'],
    ['Divya!', 'special character'],
    ['தமிழ்', 'non latin script'],
  ])('rejects %p (%s) with a friendly message', (name) => {
    const error = validatePersonName(name as string);
    expect(error).toMatch(/letters|full name/i);
  });

  it('calls out extra spaces explicitly instead of the letters rule', () => {
    expect(validatePersonName('Divya  Swarupa')).toBe(
      'Please remove extra spaces in the name.',
    );
  });

  it('rejects a name beyond the maximum length', () => {
    expect(validatePersonName('A'.repeat(21))).toBe(
      'Name must be 20 characters or fewer.',
    );
  });
});

describe('assertValidProfileEdits', () => {
  it('passes for a valid name and Indian mobile', () => {
    expect(() =>
      assertValidProfileEdits('Divya Swarupa', '9876543210'),
    ).not.toThrow();
  });

  it('raises the name failure first', () => {
    expect(() => assertValidProfileEdits('', '9876543210')).toThrow(
      ProfileValidationError,
    );
    expect(() => assertValidProfileEdits('', '9876543210')).toThrow(
      /full name/i,
    );
  });

  it('passes for a valid name and a country-prefixed Indian mobile', () => {
    expect(() =>
      assertValidProfileEdits('Divya Swarupa', '+919876543210'),
    ).not.toThrow();
  });

  it('raises the phone failure when the name is fine', () => {
    expect(() => assertValidProfileEdits('Divya', '1234567890')).toThrow(
      /mobile number/i,
    );
    expect(() => assertValidProfileEdits('Divya', '+441234567890')).toThrow(
      /mobile number/i,
    );
  });
});
