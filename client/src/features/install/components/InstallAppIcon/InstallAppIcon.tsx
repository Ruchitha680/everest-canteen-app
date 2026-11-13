import { useMemo } from 'react';
import { Image, View } from 'react-native';

import { createStyles } from './InstallAppIcon.styles';

interface InstallAppIconProps {
  compact?: boolean;
  size?: number;
}

export function InstallAppIcon({ compact = false, size }: InstallAppIconProps) {
  const styles = useMemo(
    () => createStyles({ compact, size }),
    [compact, size],
  );

  return (
    <View style={styles.container} testID="install-app-icon">
      <Image
        source={{ uri: '/app-icon-192.png?v=3' }}
        style={styles.image}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}
