import { StyleSheet } from 'react-native';

interface InstallAppIconStyleParams {
  compact: boolean;
  size?: number;
}

export function createStyles({ compact, size }: InstallAppIconStyleParams) {
  const resolvedSize = size ?? (compact ? 40 : 48);

  return StyleSheet.create({
    container: {
      width: resolvedSize,
      height: resolvedSize,
      alignItems: 'center',
      justifyContent: 'center',
    },
    image: {
      width: resolvedSize,
      height: resolvedSize,
      borderRadius: Math.round(resolvedSize * 0.25),
    },
  });
}
