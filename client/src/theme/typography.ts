import { TextStyle } from 'react-native';

export const typography = {
  family: {
    regular: 'Poppins_400Regular',
    semibold: 'Poppins_600SemiBold',
  },
  size: {
    sm: 14,
    md: 16,
    lg: 24,
  },
  weight: {
    regular: '400' as TextStyle['fontWeight'],
    semibold: '600' as TextStyle['fontWeight'],
  },
} as const;
