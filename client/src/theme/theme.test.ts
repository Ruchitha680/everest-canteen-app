import { getTheme } from './theme';

const HEX = /^#[0-9A-F]{6}$/i;

const HERO_TOKENS = ['accent', 'textOnAccent', 'brandHeader'] as const;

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
      expect(theme.splash).toBeDefined();
      expect(theme.shadow).toBeDefined();
      expect(theme.splashLogoShadow).toBeDefined();
    });
  });

  it('keeps the specified amber brand and cream light background', () => {
    [getTheme('light'), getTheme('dark')].forEach((theme) => {
      expect(theme.colors.accent).toBe('#ECA508');
    });
    expect(getTheme('light').colors.bg).toBe('#F5EDE2');
  });

  it('matches the supplied light and dark theme color tokens', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.onPrimary).toBe('#25231F');
    expect(light.bg).toBe('#F5EDE2');
    expect(light.card).toBe('#FFFFFF');
    expect(light.inputBg).toBe('#FFFFFF');
    expect(light.navBg).toBe('#FFFFFF');
    expect(light.bgSoft).toBe('#F9EFDF');
    expect(light.muted).toBe('#776E5D');
    expect(light.placeholder).toBe('#9A9A9A');
    expect(light.divider).toBe('#E5DCCD');
    expect(light.line).toBe('#25231F');
    expect(light.tint).toBe('rgba(236, 165, 8, 0.14)');
    expect(light.iconBg).toBe('#ECA508');
    expect(light.track).toBe('#E5DCCD');
    expect(light.chipOffBg).toBe('#FFFFFF');
    expect(light.chipOffText).toBe('#25231F');
    expect(light.green).toBe('#1E6B47');
    expect(light.greenTint).toBe('#DDF3E7');
    expect(light.red).toBe('#F05757');
    expect(light.redTint).toBe('rgba(240, 87, 87, 0.14)');
    expect(light.profileSolid).toBe('#B3261E');
    expect(light.ticketSolid).toBe('#F05757');
    expect(light.profileControlBg).toBe('#FFFFFF');
    expect(light.profileToggleOnKnob).toBe('#FFFFFF');
    expect(light.profileToggleOffTrack).toBe('#C9C9C9');

    expect(dark.bg).toBe('#1C1A17');
    expect(dark.card).toBe('#3B372F');
    expect(dark.inputBg).toBe('#3B372F');
    expect(dark.navBg).toBe('#2A2722');
    expect(dark.bgSoft).toBe('#2A2722');
    expect(dark.text).toBe('#F5EDE2');
    expect(dark.muted).toBe('#B5AB98');
    expect(dark.placeholder).toBe('#B5AB98');
    expect(dark.divider).toBe('#4A463E');
    expect(dark.line).toBe('#F5EDE2');
    expect(dark.tint).toBe('rgba(236, 165, 8, 0.18)');
    expect(dark.iconBg).toBe('#ECA508');
    expect(dark.track).toBe('#4A463E');
    expect(dark.chipOffBg).toBe('#33302A');
    expect(dark.chipOffText).toBe('#F5EDE2');
    expect(dark.green).toBe('#86EFAC');
    expect(dark.greenTint).toBe('rgba(134, 239, 172, 0.16)');
    expect(dark.red).toBe('#F97070');
    expect(dark.redTint).toBe('rgba(249, 112, 112, 0.18)');
    expect(dark.profileControlBg).toBe('#3C3731');
    expect(dark.profileToggleOnKnob).toBe('#3B372F');
    expect(dark.profileToggleOffTrack).toBe('#5A5A5A');
    expect(dark.profileToggleOffKnob).toBe('#B5AB98');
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
    expect(light.accent).toBe('#ECA508');
    expect(light.textOnAccent).toBe('#25231F');
  });

  it('uses the specified charcoal text on amber surfaces in both modes', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.textOnAccent).toBe('#25231F');
    expect(dark.textOnAccent).toBe('#25231F');
  });

  it('keeps the brand accent available in both modes', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.accent).toBe('#ECA508');
    expect(dark.accent).toBe('#ECA508');
    expect(dark.accent).toBe(light.accent);
  });

  it('exposes the three static splash dot colors in each mode', () => {
    const light = getTheme('light');
    const dark = getTheme('dark');

    expect(light.colors.splashDotDim).toBe(light.palette.splashDotDimLight);
    expect(light.colors.splashDotMedium).toBe(
      light.palette.splashDotMediumLight,
    );
    expect(light.colors.splashDotBright).toBe(light.palette.splashDotBright);
    expect(dark.colors.splashDotDim).toBe(dark.palette.splashDotDimDark);
    expect(dark.colors.splashDotMedium).toBe(dark.palette.splashDotMediumDark);
    expect(dark.colors.splashDotBright).toBe(dark.palette.splashDotBright);
  });

  it('flips the inverse ink from dark charcoal to white', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;

    expect(light.onSplash).toBe('#25231F');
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

  it('exposes serif and sans styles for the splash wordmark and tagline', () => {
    [getTheme('light'), getTheme('dark')].forEach((theme) => {
      const { splashTitle, splashTagline } = theme.typography.textStyles;

      expect(splashTitle.fontFamily).toBe(theme.typography.family.displayBold);
      expect(splashTitle.fontSize).toBe(28);
      expect(splashTitle.color).toBe(theme.colors.splashTitle);

      expect(splashTagline.fontFamily).toBe(theme.typography.family.regular);
      expect(splashTagline.fontSize).toBe(16);
      expect(splashTagline.color).toBe(theme.colors.splashTagline);
    });
  });

  it('exposes distinct light and dark splash colors and logo shadows', () => {
    const light = getTheme('light');
    const dark = getTheme('dark');

    expect(light.colors.splashBackground).toBe(light.palette.splashBgLight);
    expect(dark.colors.splashBackground).toBe(dark.palette.splashBgDark);
    expect(light.colors.splashTitle).toBe(light.palette.splashTitleLight);
    expect(dark.colors.splashTitle).toBe(dark.palette.splashTitleDark);
    expect(light.colors.splashTagline).toBe(light.palette.splashTaglineLight);
    expect(dark.colors.splashTagline).toBe(dark.palette.splashTaglineDark);
    expect(light.colors.splashBackground).not.toBe(
      dark.colors.splashBackground,
    );
    expect(light.splashLogoShadow).not.toEqual(dark.splashLogoShadow);
  });

  it('inverts non-hero surfaces and text for dark mode', () => {
    const light = getTheme('light').colors;
    const dark = getTheme('dark').colors;
    expect(dark.surface).not.toBe(light.surface);
    expect(dark.card).toBe('#3B372F');
    expect(dark.inputBg).toBe('#3B372F');
    expect(dark.navBg).toBe('#2A2722');
    expect(parseInt(dark.card.slice(1, 3), 16)).toBeLessThan(80);
    expect(dark.heading).not.toBe(light.heading);
    expect(dark.text).not.toBe(light.text);
  });

  it('keeps palette values in supported color formats', () => {
    const paletteValues = Object.values(getTheme('light').palette);
    paletteValues.forEach((value) =>
      expect(value).toMatch(/^(#[0-9A-F]{6}|rgba\(.+\))$/i),
    );
  });

  it('sources every semantic color of BOTH maps from the palette', () => {
    const theme = getTheme('light');
    const paletteValues = new Set<string>(Object.values(theme.palette));
    [theme.colors, getTheme('dark').colors].forEach((map) => {
      Object.entries(map).forEach(([name, value]) => {
        if (value.startsWith('rgba(')) {
          expect(value).toMatch(/^rgba\(/);
          if (name !== 'overlay') {
            expect(paletteValues.has(value)).toBe(true);
          }
          return;
        }
        expect([name, value]).toEqual([name, expect.stringMatching(HEX)]);
        expect(paletteValues.has(value)).toBe(true);
      });
    });
  });

  it('exposes Outfit and Fraunces weights and icon glyphs by loadable names', () => {
    const family = getTheme('light').typography.family;

    expect(family.regular).toBe('Outfit_400Regular');
    expect(family.medium).toBe('Outfit_500Medium');
    expect(family.semibold).toBe('Outfit_600SemiBold');
    expect(family.bold).toBe('Outfit_700Bold');
    expect(family.display).toBe('Fraunces_600SemiBold');
    expect(family.displayRegular).toBe('Fraunces_400Regular');
    expect(family.displayMedium).toBe('Fraunces_500Medium');
    expect(family.displayBold).toBe('Fraunces_700Bold');
    expect(family.icon).toBe('MaterialSymbols_400Regular');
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
        displayXL: expect.any(Object),
        heading1: expect.any(Object),
        heading2: expect.any(Object),
        heading3: expect.any(Object),
        dialogTitle: expect.any(Object),
        bodyL: expect.any(Object),
        bodyM: expect.any(Object),
        bodyS: expect.any(Object),
        micro: expect.any(Object),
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
    expect(typography.textStyles.displayXL.fontSize).toBe(30);
    expect(typography.textStyles.displayXL.lineHeight).toBe(36);
    expect(typography.textStyles.heading1.fontFamily).toBe(
      'Fraunces_600SemiBold',
    );
    expect(typography.textStyles.bodyL.fontFamily).toBe('Outfit_400Regular');
    expect(typography.textStyles.heading1.fontSize).toBe(28);
    expect(typography.textStyles.heading1.lineHeight).toBe(33.6);
    expect(typography.textStyles.heading2.fontSize).toBe(24);
    expect(typography.textStyles.heading2.lineHeight).toBe(28.8);
    expect(typography.textStyles.heading3.fontSize).toBe(22);
    expect(typography.textStyles.heading3.lineHeight).toBe(26.4);
    expect(typography.textStyles.dialogTitle.fontSize).toBe(20);
    expect(typography.textStyles.cardTitle.fontSize).toBe(18);
    expect(typography.textStyles.bodyL.fontSize).toBe(16);
    expect(typography.textStyles.bodyM.fontSize).toBe(15);
    expect(typography.textStyles.label.fontSize).toBe(13);
    expect(typography.textStyles.caption.fontSize).toBe(12);
    expect(typography.textStyles.micro.fontSize).toBe(11);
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
    expect(dark.shadow).not.toEqual(light.shadow);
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
      expect(Number.isFinite(style.lineHeight)).toBe(true);
      expect(style.lineHeight).toBeGreaterThanOrEqual(style.fontSize);
      expect(style.lineHeight).toBe(typography.lineHeightFor(style.fontSize));
    });
  });

  it('renders shadows on both supported platforms', () => {
    const lightShadow = getTheme('light').shadow;
    const darkShadow = getTheme('dark').shadow;
    expect(lightShadow.shadowColor).toBeDefined();
    expect(lightShadow.shadowOffset).toBeDefined();
    expect(typeof lightShadow.shadowOpacity).toBe('number');
    expect(typeof lightShadow.shadowRadius).toBe('number');
    expect(typeof lightShadow.elevation).toBe('number');
    expect(lightShadow.boxShadow).toContain('rgba(37, 35, 31, 0.08)');
    expect(darkShadow.boxShadow).toContain('rgba(245, 237, 226, 0.10)');
  });
});
