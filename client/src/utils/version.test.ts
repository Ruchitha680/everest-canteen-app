import { parseAppVersion, toAndroidVersionCode } from './version';

describe('parseAppVersion', () => {
  it('parses a well-formed Major.Minor.Patch version', () => {
    expect(parseAppVersion('1.2.3')).toStrictEqual({
      major: 1,
      minor: 2,
      patch: 3,
    });
  });

  it('parses zero values', () => {
    expect(parseAppVersion('0.0.0')).toStrictEqual({
      major: 0,
      minor: 0,
      patch: 0,
    });
  });

  it('parses large patch numbers', () => {
    expect(parseAppVersion('1.0.1234')).toStrictEqual({
      major: 1,
      minor: 0,
      patch: 1234,
    });
  });

  it('rejects an empty string', () => {
    expect(() => parseAppVersion('')).toThrow('Invalid app version');
  });

  it('rejects a version with a missing segment', () => {
    expect(() => parseAppVersion('1.2')).toThrow('Invalid app version');
  });

  it('rejects a version with a non-numeric segment', () => {
    expect(() => parseAppVersion('1.2.x')).toThrow('Invalid app version');
  });

  it('rejects a version with a leading v', () => {
    expect(() => parseAppVersion('v1.2.3')).toThrow('Invalid app version');
  });

  it('rejects a version with surrounding whitespace', () => {
    expect(() => parseAppVersion(' 1.2.3 ')).toThrow('Invalid app version');
  });

  it('rejects a negative segment', () => {
    expect(() => parseAppVersion('1.-2.3')).toThrow('Invalid app version');
  });

  it('rejects prerelease build metadata', () => {
    expect(() => parseAppVersion('1.2.3-beta.1')).toThrow(
      'Invalid app version',
    );
  });
});

describe('toAndroidVersionCode', () => {
  it('maps 1.0.0 to 1000000', () => {
    expect(toAndroidVersionCode('1.0.0')).toBe(1_000_000);
  });

  it('maps 1.0.1 to 1000001', () => {
    expect(toAndroidVersionCode('1.0.1')).toBe(1_000_001);
  });

  it('maps 1.2.3 to 1020003', () => {
    expect(toAndroidVersionCode('1.2.3')).toBe(1_020_003);
  });

  it('maps 2.3.45 to 2030045', () => {
    expect(toAndroidVersionCode('2.3.45')).toBe(2_030_045);
  });

  it('rejects a patch version that overflows the minor slot', () => {
    // 1.0.10000 previously encoded to 1010000, colliding with 1.1.0.
    expect(() => toAndroidVersionCode('1.0.10000')).toThrow(
      'Invalid app version',
    );
  });

  it('rejects a minor version that overflows the major slot', () => {
    // 1.100.0 would encode to 2000000, colliding with 2.0.0.
    expect(() => toAndroidVersionCode('1.100.0')).toThrow(
      'Invalid app version',
    );
  });

  it('rejects a version code that exceeds the Android maximum', () => {
    expect(() => toAndroidVersionCode('2148.0.0')).toThrow(
      'Invalid app version',
    );
  });

  it('increases monotonically across consecutive patch releases', () => {
    const codes = ['1.0.0', '1.0.1', '1.0.2', '1.0.99', '1.1.0'].map(
      toAndroidVersionCode,
    );

    for (let i = 1; i < codes.length; i += 1) {
      expect(codes[i]).toBeGreaterThan(codes[i - 1] as number);
    }
  });

  it('propagates the validation error for a malformed version', () => {
    expect(() => toAndroidVersionCode('nope')).toThrow('Invalid app version');
  });
});
