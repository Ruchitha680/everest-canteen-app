import { useCallback, useState } from 'react';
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
        /**
         * `contain`, not `cover`. The card gives the photo a fixed-width box, so
         * filling it would crop and zoom whatever did not match the box shape —
         * which is most chef photos. Fitting the whole photo keeps what the
         * chef picked visible; `colors.surface` shows through as the letterbox.
         */
        resizeMode="contain"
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
