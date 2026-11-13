import {
  InvalidPhoneError,
  isValidIndianPhone,
  normalizeIndianPhone,
  toCanonicalIndianPhone,
} from './phone';

describe('toCanonicalIndianPhone', () => {
  it.each([
    ['+919999999999', 'already canonical +91'],
    ['+91 99999 99999', 'spaced +91'],
    ['9999999999', 'bare 10-digit national number'],
    ['  9999999999  ', 'bare 10-digit with surrounding whitespace'],
  ])('canonicalizes %p -> +919999999999 (%s)', (input) => {
    expect(toCanonicalIndianPhone(input as string)).toBe('+919999999999');
  });

  it('canonicalizes a spaced national number', () => {
    expect(toCanonicalIndianPhone('98765 43210')).toBe('+919876543210');
  });

  it.each([
    ['', 'empty'],
    ['   ', 'whitespace only'],
    ['12345', 'too short'],
    ['1234567890', 'starts with 1'],
    ['5987654321', 'starts with 5'],
    ['987654321', 'only 9 digits'],
    ['98765432100', '11 digits'],
    ['98765O4321', 'letter o inside'],
    ['+441234567890', 'non-Indian country code'],
    ['+19999999999', 'legacy +1 payload'],
  ])('rejects %p (%s)', (input) => {
    expect(() => toCanonicalIndianPhone(input as string)).toThrow(
      InvalidPhoneError,
    );
    expect(() => toCanonicalIndianPhone(input as string)).toThrow(
      /mobile number|6-9|10-digit/i,
    );
  });
});

describe('isValidIndianPhone', () => {
  it.each(['9876543210', '+919876543210', '+91 98765 43210', ' 9876543210 '])(
    'accepts %p',
    (input) => {
      expect(isValidIndianPhone(input as string)).toBe(true);
    },
  );

  it.each(['1234567890', '+441234567890', '+19999999999', '', 'abc'])(
    'rejects %p',
    (input) => {
      expect(isValidIndianPhone(input as string)).toBe(false);
    },
  );
});

describe('normalizeIndianPhone', () => {
  it.each([
    ['+919999999999', 'already canonical +91'],
    ['+91 99999 99999', 'spaced +91'],
    ['9999999999', 'bare 10-digit national number'],
    ['  9999999999  ', 'bare 10-digit with surrounding whitespace'],
    ['+19999999999', 'legacy +1 prefix enclosing Indian number'],
  ])('normalizes %p -> +919999999999 (%s)', (input) => {
    expect(normalizeIndianPhone(input as string)).toBe('+919999999999');
  });

  it('leaves empty/undefined untouched', () => {
    expect(normalizeIndianPhone(undefined)).toBeUndefined();
    expect(normalizeIndianPhone('   ')).toBeUndefined();
    expect(normalizeIndianPhone(null)).toBeUndefined();
  });

  it('leaves an unrecognized number as-is', () => {
    expect(normalizeIndianPhone('abc')).toBe('abc');
    expect(normalizeIndianPhone('12345')).toBe('12345');
    expect(normalizeIndianPhone('+441234567890')).toBe('+441234567890');
  });

  it('keeps the +91 prefix for a 12-digit payload', () => {
    expect(normalizeIndianPhone('+915098765432')).toBe('+915098765432');
  });
});
