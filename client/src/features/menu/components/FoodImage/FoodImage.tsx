import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { SkeletonImage } from '../SkeletonImage/SkeletonImage';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './FoodImage.styles';

interface FoodImageProps {
  uri: string | null;
  label: string;
  desaturated?: boolean;
}

export function FoodImage({ uri, label, desaturated }: FoodImageProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  const onLoad = useCallback(() => setLoaded(true), []);
  const onError = useCallback(() => setFailed(true), []);

  if (!uri || failed) {
    return <SkeletonImage desaturated={desaturated} missing />;
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      {!loaded ? <SkeletonImage /> : null}
      <Image
        testID="food-image"
        source={{ uri }}
        accessibilityLabel={label}
        accessibilityRole="image"
        resizeMode="cover"
        style={[
          styles.fill,
          !loaded && styles.hidden,
          desaturated && styles.dimmed,
        ]}
        onLoad={onLoad}
        onError={onError}
      />
    </View>
  );
}
