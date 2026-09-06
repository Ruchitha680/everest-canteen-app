import { buildAutofillResetCss } from './autofill';
import { palette } from './colors';
import { getTheme } from './theme';

describe('buildAutofillResetCss', () => {
  it('paints web autofill with the light tint while keeping theme text', () => {
    const theme = getTheme('light');
    const css = buildAutofillResetCss('light');

    expect(css).toContain(`background-color: ${palette.autofillBlueLight}`);
    expect(css).toContain(
      `-webkit-box-shadow: 0 0 0 1000px ${palette.autofillBlueLight} inset`,
    );
    expect(css).toContain(`${theme.colors.text} !important`);
  });

  it('paints web autofill with the dark tint while keeping theme text', () => {
    const theme = getTheme('dark');
    const css = buildAutofillResetCss('dark');

    expect(css).toContain(`background-color: ${palette.autofillBlueDark}`);
    expect(css).toContain(
      `-webkit-box-shadow: 0 0 0 1000px ${palette.autofillBlueDark} inset`,
    );
    expect(css).toContain(`${theme.colors.text} !important`);
  });

  it('neutralizes hover, focus, and active autofill states with important flags', () => {
    const css = buildAutofillResetCss('light');

    expect(css.match(/:-webkit-autofill/g)).toHaveLength(4);
    expect(css).toContain('-webkit-autofill:active');
    expect(css.match(/!important/g)).toHaveLength(3);
  });

  it('overrides the native autofill background with the tinted fill', () => {
    const css = buildAutofillResetCss('light');

    expect(css).toContain(
      `background-color: ${palette.autofillBlueLight} !important`,
    );
    expect(css).toContain(
      `-webkit-box-shadow: 0 0 0 1000px ${palette.autofillBlueLight} inset !important`,
    );
  });

  it('treats every input identically with no read-only carve-out', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const css = buildAutofillResetCss(scheme);
      expect(css).not.toContain('input[readonly]');
      expect(css).not.toContain('#2B3252');
      expect(css).not.toContain('#E8ECFC');
    }
  });
});
