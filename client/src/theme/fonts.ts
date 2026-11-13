import { Platform } from 'react-native';

const BODY_FALLBACK =
  "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const DISPLAY_FALLBACK = 'Georgia, serif';

function withWebFallback(family: string, fallback: string): string {
  return Platform.OS === 'web' ? `${family}, ${fallback}` : family;
}

export const fonts = {
  serif: withWebFallback('serif', DISPLAY_FALLBACK),
  regular: withWebFallback('Outfit_400Regular', BODY_FALLBACK),
  medium: withWebFallback('Outfit_500Medium', BODY_FALLBACK),
  semibold: withWebFallback('Outfit_600SemiBold', BODY_FALLBACK),
  bold: withWebFallback('Outfit_700Bold', BODY_FALLBACK),
  extrabold: withWebFallback('Outfit_700Bold', BODY_FALLBACK),
  display: withWebFallback('Fraunces_600SemiBold', DISPLAY_FALLBACK),
  displayRegular: withWebFallback('Fraunces_400Regular', DISPLAY_FALLBACK),
  displayMedium: withWebFallback('Fraunces_500Medium', DISPLAY_FALLBACK),
  displayBold: withWebFallback('Fraunces_700Bold', DISPLAY_FALLBACK),
  icons: withWebFallback('MaterialSymbols_400Regular', BODY_FALLBACK),
} as const;

export type FontToken = keyof typeof fonts;
