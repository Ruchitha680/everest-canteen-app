import { palette } from './colors';

export type AutofillScheme = 'light' | 'dark';

const AUTOFILL_COLORS: Record<
  AutofillScheme,
  { background: string; text: string }
> = {
  light: {
    background: palette.autofillBlueLight,
    text: palette.textGray,
  },
  dark: {
    background: palette.autofillBlueDark,
    text: palette.darkText,
  },
};

export function buildAutofillResetCss(scheme: AutofillScheme): string {
  const { background, text } = AUTOFILL_COLORS[scheme];
  return `
input:-webkit-autofill,
input:-webkit-autofill:hover,
input:-webkit-autofill:focus,
input:-webkit-autofill:active {
  background-color: ${background} !important;
  -webkit-box-shadow: 0 0 0 1000px ${background} inset !important;
  -webkit-text-fill-color: ${text} !important;
  caret-color: ${text};
  transition: background-color 5000s ease-in-out 0s;
}
`;
}
