import { buildAutofillResetCss } from './autofill';
import { getTheme } from './theme';

describe('buildAutofillResetCss', () => {
  it('paints web autofill with the default light input tokens', () => {
    const theme = getTheme('light');
    const css = buildAutofillResetCss('light');

    expect(css).toContain(`1000px ${theme.colors.card} inset !important`);
    expect(css).toContain(`${theme.colors.text} !important`);
  });

  it('paints web autofill with the default dark input tokens in dark mode', () => {
    const theme = getTheme('dark');
    const css = buildAutofillResetCss('dark');

    expect(css).toContain(`1000px ${theme.colors.card} inset !important`);
    expect(css).toContain(`${theme.colors.text} !important`);
    expect(css.toLowerCase()).not.toContain('#ffffff');
  });

  it('neutralizes hover, focus, and active autofill states with important flags', () => {
    const css = buildAutofillResetCss('light');

    expect(css.match(/:-webkit-autofill/g)).toHaveLength(4);
    expect(css).toContain('-webkit-autofill:active');
    expect(css.match(/!important/g)).toHaveLength(2);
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
