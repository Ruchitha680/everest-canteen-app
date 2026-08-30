export const fonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
  extrabold: 'Poppins_800ExtraBold',

  // Icon glyphs (not a text family): used only for a couple of UI glyphs.
  icons: 'MaterialSymbols_400Regular',
} as const;

export type FontToken = keyof typeof fonts;
