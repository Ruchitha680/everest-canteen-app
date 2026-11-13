import { timingSafeEquals } from './timingSafeEquals';

describe('timingSafeEquals', () => {
  it('matches identical strings', () => {
    expect(timingSafeEquals('abc123', 'abc123')).toBe(true);
  });

  it('rejects a different string of the same length', () => {
    expect(timingSafeEquals('abc123', 'abc124')).toBe(false);
  });

  it('rejects a different-length string instead of throwing', () => {
    expect(timingSafeEquals('abc', 'abcd')).toBe(false);
    expect(timingSafeEquals('', 'a')).toBe(false);
  });

  it('matches the empty string only against itself', () => {
    expect(timingSafeEquals('', '')).toBe(true);
  });

  it('compares multi-byte characters by byte length', () => {
    expect(timingSafeEquals('café', 'café')).toBe(true);
    expect(timingSafeEquals('café', 'cafe')).toBe(false);
  });
});
