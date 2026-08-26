import { getTheme } from './theme';

const HEX = /^#[0-9A-F]{6}$/i;

const HERO_TOKENS = [
  'background',
  'textPrimary',
  'accent',
  'price',
  'activeTab',
] as const;

describe('theme', () => {
  it('exposes every design token group in each resolved mode', () => {
    [getTheme('light'), getTheme('dark')].forEach((theme) => {
      expect(theme.palette).toBeDefined();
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
  });

  it('keeps brand yellow in both modes and light gray in the light map', () => {
    [getTheme('light'), getTheme('dark')].forEach((theme) => {
      expect(theme.colors.background).toBe('#E3A73B');
    });
    expect(Object.values(getTheme('light').colors)).toContain('#F7F7F7');
  });

  it('resolves the light map unless dark is requested', () => {
    const light = getTheme('light');
    expect(getTheme(null).colors).toEqual(light.colors);
    expect(getTheme(undefined).colors).toEqual(light.colors);
    expect(getTheme('light').colors).toEqual(light.colors);
    expect(getTheme('dark').colors).not.toEqual(light.colors);
  });

  it('exposes the same color token names in both modes', () => {
    const light = getTheme('light');
    const dark = getTheme('dark');
    expect(Object.keys(dark.colors).sort()).toEqual(
      Object.keys(light.colors).sort(),
    );
  });

  it('keeps hero tokens identical across modes', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;
    HERO_TOKENS.forEach((token) => {
      expect(dark[token]).toBe(light[token]);
    });
    expect(light.background).toBe('#E3A73B');
    expect(light.textPrimary).toBe('#FFFFFF');
  });

  it('keeps text sitting on accent surfaces white in both modes', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.textOnAccent).toBe('#FFFFFF');
    expect(dark.textOnAccent).toBe('#FFFFFF');
  });

  it('keeps the splash background as the same brand yellow in both modes', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.splashBackground).toBe('#E3A73B');
    expect(dark.splashBackground).toBe('#E3A73B');
    expect(dark.splashBackground).toBe(light.splashBackground);
  });

  it('flips the splash ink from dark charcoal to white', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.onSplash).toBe('#212121');
    expect(dark.onSplash).toBe('#FFFFFF');
    expect(dark.onSplash).not.toBe(light.onSplash);
  });

  it('exposes display styles for the splash wordmark and tagline', () => {
    [getTheme('light'), getTheme('dark')].forEach((theme) => {
      const { appTitle, appTagline } = theme.typography.textStyles;

      expect(appTitle.fontFamily).toBe(theme.fonts.extrabold);
      expect(appTitle.fontSize).toBe(48);
      expect(appTitle.color).toBe(theme.colors.onSplash);

      expect(appTagline.fontFamily).toBe(theme.fonts.medium);
      expect(appTagline.fontSize).toBe(16);
      expect(appTagline.color).toBe(theme.colors.onSplash);
    });
  });

  it('inverts non-hero surfaces and text for dark mode', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;
    expect(dark.surface).not.toBe(light.surface);
    expect(dark.card).toBe('#2A2A2C');
    expect(parseInt(dark.card.slice(1, 3), 16)).toBeLessThan(80);
    expect(dark.heading).not.toBe(light.heading);
    expect(dark.text).not.toBe(light.text);
  });

  it('writes every raw hex exactly once inside the palette', () => {
    const paletteValues = Object.values(getTheme('light').palette);
    paletteValues.forEach((value) => expect(value).toMatch(HEX));
    expect(new Set(paletteValues).size).toBe(paletteValues.length);
  });

  it('sources every semantic color of BOTH maps from the palette', () => {
    const theme = getTheme('light');
    const paletteValues = new Set<string>(Object.values(theme.palette));
    [theme.colors, getTheme('dark').colors].forEach((map) => {
      Object.entries(map).forEach(([name, value]) => {
        if (name === 'overlay') {
          expect(value).toMatch(/^rgba\(/);
          return;
        }
        expect([name, value]).toEqual([name, expect.stringMatching(HEX)]);
        expect(paletteValues.has(value)).toBe(true);
      });
    });
  });

  it('exposes Poppins weights, a display serif, slab and Nunito tickets fonts, and icon glyphs by exact loadable names', () => {
    const fontEntries = Object.entries(getTheme('light').fonts);
    expect(fontEntries).toHaveLength(12);
    fontEntries.forEach(([key, name]) => {
      if (key === 'display') {
        expect(name).toBe('PlayfairDisplay_700Bold');
        return;
      }
      if (key === 'icons') {
        expect(name).toBe('MaterialSymbols_400Regular');
        return;
      }
      if (key === 'slab') {
        expect(name).toBe('RobotoSlab_700Bold');
        return;
      }
      if (key.startsWith('nunito')) {
        expect([
          'nunitoRegular',
          'nunitoMedium',
          'nunitoSemibold',
          'nunitoBold',
        ]).toContain(key);
        expect(name).toMatch(
          /^Nunito_(400|500|600|700)(Regular|Medium|SemiBold|Bold)$/,
        );
        return;
      }
      expect(['regular', 'medium', 'semibold', 'bold', 'extrabold']).toContain(
        key,
      );
      expect(name).toMatch(
        /^Poppins_(400|500|600|700|800)(Regular|Medium|SemiBold|Bold|ExtraBold)$/,
      );
    });
  });

  it('builds text styles only from active-mode fonts and colors', () => {
    const schemes = ['light', 'dark'] as const;
    schemes.forEach((scheme) => {
      const theme = getTheme(scheme);
      const fontNames = new Set(Object.values(theme.fonts));
      const colorValues = new Set<string>(Object.values(theme.colors));
      Object.values(theme.typography.textStyles).forEach((style) => {
        expect(fontNames.has(style.fontFamily)).toBe(true);
        expect(typeof style.fontSize).toBe('number');
        if ('color' in style && style.color !== undefined) {
          expect(colorValues.has(style.color)).toBe(true);
        }
      });
    });
  });

  it('keeps mode-neutral numeric scales identical across modes', () => {
    const light = getTheme('light');
    const dark = getTheme('dark');
    expect(dark.fonts).toEqual(light.fonts);
    expect(dark.spacing).toEqual(light.spacing);
    expect(dark.radius).toEqual(light.radius);
    expect(dark.dimensions).toEqual(light.dimensions);
    expect(dark.shadow).toEqual(light.shadow);
    Object.values(light.spacing).forEach((step) =>
      expect(step).toBeGreaterThan(0),
    );
    expect(Object.keys(light.spacing).length).toBeGreaterThanOrEqual(6);
  });

  it('renders shadows on both supported platforms', () => {
    const shadow = getTheme('light').shadow;
    expect(shadow.shadowColor).toBeDefined();
    expect(shadow.shadowOffset).toBeDefined();
    expect(typeof shadow.shadowOpacity).toBe('number');
    expect(typeof shadow.shadowRadius).toBe('number');
    expect(typeof shadow.elevation).toBe('number');
  });
});
