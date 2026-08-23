export const fonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
  extrabold: 'Poppins_800ExtraBold',
  display: 'PlayfairDisplay_700Bold',
  icons: 'MaterialSymbols_400Regular',
} as const;

export type FontToken = keyof typeof fonts;
