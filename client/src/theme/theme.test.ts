import { theme } from './theme';

const HEX = /^#[0-9A-F]{6}$/i;

describe('theme', () => {
  it('exposes every design token group', () => {
    expect(theme.colors).toBeDefined();
    expect(theme.fonts).toBeDefined();
    expect(theme.typography).toBeDefined();
    expect(theme.typography.family).toBeDefined();
    expect(theme.typography.size).toBeDefined();
    expect(theme.typography.textStyles).toBeDefined();
    expect(theme.spacing).toBeDefined();
    expect(theme.radius).toBeDefined();
    expect(theme.dimensions).toBeDefined();
    expect(theme.shadow).toBeDefined();
  });

  it('keeps brand yellow and light gray available as tokens', () => {
    expect(theme.colors.background).toBe('#ECA508');
    expect(Object.values(theme.colors)).toContain('#F7F7F7');
  });

  it('writes every raw hex exactly once inside the palette', () => {
    const paletteValues = Object.values(theme.palette);
    paletteValues.forEach((value) => expect(value).toMatch(HEX));
    expect(new Set(paletteValues).size).toBe(paletteValues.length);
  });

  it('sources every semantic color from the palette', () => {
    const paletteValues = new Set(Object.values(theme.palette));
    Object.entries(theme.colors).forEach(([name, value]) => {
      expect([name, value]).toEqual([name, expect.stringMatching(HEX)]);
      expect(paletteValues.has(value)).toBe(true);
    });
  });

  it('exposes five Poppins weights by exact loadable names', () => {
    const fontEntries = Object.entries(theme.fonts);
    expect(fontEntries).toHaveLength(5);
    fontEntries.forEach(([key, name]) => {
      expect(['regular', 'medium', 'semibold', 'bold', 'extrabold']).toContain(
        key,
      );
      expect(name).toMatch(
        /^Poppins_(400|500|600|700|800)(Regular|Medium|SemiBold|Bold|ExtraBold)$/,
      );
    });
  });

  it('builds text styles only from theme fonts, sizes and colors', () => {
    const fontNames = new Set(Object.values(theme.fonts));
    const colorValues = new Set(Object.values(theme.colors));
    Object.values(theme.typography.textStyles).forEach((style) => {
      expect(fontNames.has(style.fontFamily)).toBe(true);
      expect(typeof style.fontSize).toBe('number');
      if ('color' in style && style.color !== undefined) {
        expect(colorValues.has(style.color)).toBe(true);
      }
    });
  });

  it('provides usable numeric scales', () => {
    Object.values(theme.spacing).forEach((step) =>
      expect(step).toBeGreaterThan(0),
    );
    Object.values(theme.radius).forEach((step) =>
      expect(step).toBeGreaterThan(0),
    );
    Object.values(theme.dimensions).forEach((step) =>
      expect(step).toBeGreaterThan(0),
    );
    expect(Object.keys(theme.spacing).length).toBeGreaterThanOrEqual(6);
  });

  it('renders shadows on both supported platforms', () => {
    expect(theme.shadow.shadowColor).toBeDefined();
    expect(theme.shadow.shadowOffset).toBeDefined();
    expect(typeof theme.shadow.shadowOpacity).toBe('number');
    expect(typeof theme.shadow.shadowRadius).toBe('number');
    expect(typeof theme.shadow.elevation).toBe('number');
  });
});
