import strings from '../../../constants/strings.json';
import { NAME_MAX_LENGTH } from '../../../utils/validation';
import {
  validateRegistration,
  validateFullName,
  validateEmail,
} from './registrationValidation';

const registration = strings.auth.registration;

const validValues = {
  fullName: 'Alex Johnson',
  email: 'alex@example.com',
  phoneNumber: '9841000000',
  password: 'Passw0rd!',
  confirmPassword: 'Passw0rd!',
};

describe('validateRegistration', () => {
  it('returns no errors for a fully valid form', () => {
    expect(validateRegistration(validValues, 'alex@example.com')).toEqual({});
  });

  it.each([
    ['empty', ''],
    ['whitespace only', '   '],
  ])('rejects a %s full name with the verbatim message', (_case, fullName) => {
    const errors = validateRegistration({ ...validValues, fullName });

    expect(errors.fullName).toBe(registration.fullNameRequired);
    expect(errors.email).toBeUndefined();
  });

  describe('email', () => {
    it('rejects an empty email with the verbatim message', () => {
      const errors = validateRegistration({ ...validValues, email: '' });

      expect(errors.email).toBe(registration.emailRequired);
    });

    it.each([
      ['missing domain', 'alex@'],
      ['missing @', 'alex.example.com'],
      ['no tld', 'alex@example'],
      ['contains spaces', 'al ex@example.com'],
    ])('rejects %s with the verbatim message', (_case, email) => {
      const errors = validateRegistration(
        { ...validValues, email },
        email.trim().toLowerCase(),
      );

      expect(errors.email).toBe(registration.emailInvalid);
    });

    it('rejects a mismatch against the authenticated user email', () => {
      const errors = validateRegistration(validValues, 'other@example.com');

      expect(errors.email).toBe(registration.emailMismatch);
    });

    it('compares case-insensitively and ignores surrounding whitespace', () => {
      const errors = validateRegistration(
        { ...validValues, email: '  ALEX@Example.com ' },
        'alex@example.com',
      );

      expect(errors.email).toBeUndefined();
    });

    it('skips the match check when no user is authenticated yet', () => {
      expect(validateEmail(validValues.email, null)).toBeNull();
    });
  });

  it('rejects an empty phone number with the verbatim message', () => {
    const errors = validateRegistration({ ...validValues, phoneNumber: '' });

    expect(errors.phoneNumber).toBe(registration.phoneRequired);
  });

  it('rejects a whitespace-only phone number like an empty one', () => {
    const errors = validateRegistration({ ...validValues, phoneNumber: ' ' });

    expect(errors.phoneNumber).toBe(registration.phoneRequired);
  });

  it.each([
    ['too short', '984100000'],
    ['too long', '98410000001'],
  ])('rejects a %s phone number with the verbatim message', (_case, phone) => {
    const errors = validateRegistration({
      ...validValues,
      phoneNumber: phone,
    });

    expect(errors.phoneNumber).toBe(registration.phoneInvalid);
  });

  it('accepts a phone number of exactly 10 digits', () => {
    const errors = validateRegistration({
      ...validValues,
      phoneNumber: '0123456789',
    });

    expect(errors.phoneNumber).toBeUndefined();
  });

  it('rejects an empty password with the verbatim message', () => {
    const errors = validateRegistration({ ...validValues, password: '' });

    expect(errors.password).toBe(registration.passwordRequired);
  });

  it('rejects a password of exactly 7 characters (rule: minimum 8)', () => {
    const errors = validateRegistration({
      ...validValues,
      password: 'Passw0r',
      confirmPassword: 'Passw0r',
    });

    expect(errors.password).toBe(registration.passwordInvalid);
  });

  it('accepts a password of exactly 8 characters with uppercase and special', () => {
    const errors = validateRegistration({
      ...validValues,
      password: 'Passw0r!',
      confirmPassword: 'Passw0r!',
    });

    expect(errors.password).toBeUndefined();
  });

  it('rejects a password missing an uppercase letter', () => {
    const errors = validateRegistration({
      ...validValues,
      password: 'password123!',
      confirmPassword: 'password123!',
    });

    expect(errors.password).toBe(registration.passwordInvalid);
  });

  it('rejects a password missing a special character', () => {
    const errors = validateRegistration({
      ...validValues,
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    expect(errors.password).toBe(registration.passwordInvalid);
  });

  it('rejects an empty confirm password with the verbatim message', () => {
    const errors = validateRegistration({
      ...validValues,
      confirmPassword: '',
    });

    expect(errors.confirmPassword).toBe(registration.confirmPasswordRequired);
  });

  it('rejects a case-different confirm password as not matching', () => {
    const errors = validateRegistration({
      ...validValues,
      password: 'MySecure#Pass1',
      confirmPassword: 'mysecure#pass1',
    });

    expect(errors.confirmPassword).toBe(registration.passwordsDoNotMatch);
  });
});

describe('validateFullName', () => {
  it('returns null for a name at the maximum allowed length', () => {
    expect(validateFullName('A'.repeat(NAME_MAX_LENGTH))).toBeNull();
  });

  it('rejects a name that exceeds the maximum length', () => {
    expect(validateFullName('A'.repeat(NAME_MAX_LENGTH + 1))).toBe(
      registration.fullNameTooLong,
    );
  });
});
