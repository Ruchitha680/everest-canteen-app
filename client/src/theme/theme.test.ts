import { getTheme } from './theme';

const HEX = /^#[0-9A-F]{6}$/i;

const HERO_TOKENS = [
  'accent',
  'textOnAccent',
  'brandHeader',
  'delete',
  'error',
] as const;

describe('theme', () => {
  it('exposes every design token group in each resolved mode', () => {
    [getTheme('light'), getTheme('dark')].forEach((theme) => {
      expect(theme.palette).toBeDefined();
      expect(theme.colors).toBeDefined();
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
      expect(theme.colors.accent).toBe('#E3A73B');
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
    expect(light.accent).toBe('#E3A73B');
    expect(light.textOnAccent).toBe('#FFFFFF');
  });

  it('keeps text sitting on accent surfaces white in both modes', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.textOnAccent).toBe('#FFFFFF');
    expect(dark.textOnAccent).toBe('#FFFFFF');
  });

  it('keeps the brand accent available in both modes', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.accent).toBe('#E3A73B');
    expect(dark.accent).toBe('#E3A73B');
    expect(dark.accent).toBe(light.accent);
  });

  it('matches the loader background to each mode', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.loadingBackground).toBe('#E3A73B');
    expect(dark.loadingBackground).toBe('#1C1C1E');
    expect(dark.loadingBackground).not.toBe(light.loadingBackground);
  });

  it('flips the splash ink from dark charcoal to white', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.onSplash).toBe('#212121');
    expect(dark.onSplash).toBe('#FFFFFF');
    expect(dark.onSplash).not.toBe(light.onSplash);
  });

  it('keeps cancel ink black on light cards and white on dark cards', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.cancelInk).toBe('#000000');
    expect(dark.cancelInk).toBe('#FFFFFF');
    expect(dark.cancelInk).not.toBe(light.cancelInk);
  });

  it('exposes display styles for the splash wordmark and tagline', () => {
    [getTheme('light'), getTheme('dark')].forEach((theme) => {
      const { appTitle, appTagline } = theme.typography.textStyles;

      expect(appTitle.fontFamily).toBe(theme.typography.family.extrabold);
      expect(appTitle.fontSize).toBe(48);
      expect(appTitle.color).toBe(theme.colors.onSplash);

      expect(appTagline.fontFamily).toBe(theme.typography.family.medium);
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

  it('exposes Poppins text weights and icon glyphs by exact loadable names', () => {
    const family = getTheme('light').typography.family;

    expect(family.regular).toBe('Poppins_400Regular');
    expect(family.medium).toBe('Poppins_500Medium');
    expect(family.semibold).toBe('Poppins_600SemiBold');
    expect(family.bold).toBe('Poppins_700Bold');
    expect(family.extrabold).toBe('Poppins_800ExtraBold');
    expect(family.icon).toBe('MaterialSymbols_400Regular');
    expect(family.display).toBe(family.bold);
  });

  it('builds text styles only from active-mode fonts and colors', () => {
    const schemes = ['light', 'dark'] as const;
    schemes.forEach((scheme) => {
      const theme = getTheme(scheme);
      const fontNames = new Set<string>(Object.values(theme.typography.family));
      const colorValues = new Set<string>(Object.values(theme.colors));
      Object.values(theme.typography.textStyles).forEach((style) => {
        expect(fontNames.has(style.fontFamily)).toBe(true);
        expect(typeof style.fontSize).toBe('number');
        expect(typeof style.lineHeight).toBe('number');
        expect(typeof style.letterSpacing).toBe('number');
        expect(style.fontFamily).not.toBe(theme.typography.family.icon);
        if ('color' in style && style.color !== undefined) {
          expect(colorValues.has(style.color)).toBe(true);
        }
      });
    });
  });

  it('provides a compact shared size scale and named text roles', () => {
    const { typography } = getTheme('light');
    expect(
      Object.values(typography.size).filter(
        (value) => typeof value === 'number',
      ),
    ).toEqual(expect.arrayContaining([12, 14, 16, 18, 20, 24, 28, 32, 40, 48]));
    expect(typography.textStyles).toEqual(
      expect.objectContaining({
        screenTitle: expect.any(Object),
        screenTitleWide: expect.any(Object),
        sectionTitle: expect.any(Object),
        cardTitle: expect.any(Object),
        body: expect.any(Object),
        smallBody: expect.any(Object),
        caption: expect.any(Object),
        label: expect.any(Object),
        button: expect.any(Object),
        badge: expect.any(Object),
        price: expect.any(Object),
        input: expect.any(Object),
        link: expect.any(Object),
        error: expect.any(Object),
        toastTitle: expect.any(Object),
        toastBody: expect.any(Object),
      }),
    );
    expect(typography.size[14]).toBe(14);
    expect(typography.size[16]).toBe(16);
    expect(typography.iconSize.md).toBe(20);
  });

  it('keeps mode-neutral numeric scales identical across modes', () => {
    const light = getTheme('light');
    const dark = getTheme('dark');
    expect(dark.typography.family).toEqual(light.typography.family);
    expect(dark.spacing).toEqual(light.spacing);
    expect(dark.radius).toEqual(light.radius);
    expect(dark.dimensions).toEqual(light.dimensions);
    expect(dark.shadow).toEqual(light.shadow);
    Object.values(light.spacing).forEach((step) =>
      expect(step).toBeGreaterThan(0),
    );
    expect(Object.keys(light.spacing).length).toBeGreaterThanOrEqual(6);
  });

  it('keeps every text role on the shared scale with a safe line height', () => {
    const { typography } = getTheme('light');
    const scaleSizes = new Set(
      Object.values(typography.size).filter(
        (value) => typeof value === 'number',
      ),
    );

    Object.values(typography.textStyles).forEach((style) => {
      expect(scaleSizes.has(style.fontSize)).toBe(true);
      expect(Number.isInteger(style.lineHeight)).toBe(true);
      expect(style.lineHeight).toBeGreaterThanOrEqual(style.fontSize);
      expect(style.lineHeight).toBe(typography.lineHeightFor(style.fontSize));
    });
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
