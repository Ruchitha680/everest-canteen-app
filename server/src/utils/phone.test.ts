import { normalizeIndianPhone } from './phone';

describe('normalizeIndianPhone', () => {
  it.each([
    ['+917981525306', 'already canonical +91'],
    ['+91 79815 25306', 'spaced +91'],
    ['7981525306', 'bare 10-digit national number'],
    ['  7981525306  ', 'bare 10-digit with surrounding whitespace'],
    ['+17981525306', 'legacy +1 prefix enclosing Indian number'],
  ])('normalizes %p -> +917981525306 (%s)', (input) => {
    expect(normalizeIndianPhone(input as string)).toBe('+917981525306');
  });

  it('leaves empty/undefined untouched', () => {
    expect(normalizeIndianPhone(undefined)).toBeUndefined();
    expect(normalizeIndianPhone('   ')).toBeUndefined();
    expect(normalizeIndianPhone(null)).toBeUndefined();
  });

  it('leaves an unrecognized number as-is', () => {
    expect(normalizeIndianPhone('abc')).toBe('abc');
    expect(normalizeIndianPhone('12345')).toBe('12345');
  });
});
