import { useState } from 'react';
import { Image, Platform, View } from 'react-native';

import { SkeletonImage } from '../SkeletonImage/SkeletonImage';
import { createStyles } from './FoodImage.styles';

interface FoodImageProps {
  uri: string | null;
  size?: number;
  label: string;
  desaturated?: boolean;
}

const DEV_SERVER_ORIGIN = 'http://localhost:8081';

/**
 * Repo-relative public assets cannot be fetched by native Image components;
 * adb reverse maps device :8081 to the Metro/dev server, which serves
 * client/public over HTTP. Absolute/remote URIs pass through untouched.
 */
function resolveUri(uri: string): string {
  if (Platform.OS === 'web' || !uri.startsWith('/')) {
    return uri;
  }
  return `${DEV_SERVER_ORIGIN}${uri}`;
}

/**
 * Renders an item photo once loaded, falling back to the pulsing
 * SkeletonImage placeholder while loading or when the URI fails.
 */
export function FoodImage({
  uri,
  size = 120,
  label,
  desaturated,
}: FoodImageProps) {
  const styles = createStyles();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return <SkeletonImage size={size} desaturated={desaturated} />;
  }

  return (
    <View style={{ width: size, height: size }}>
      {!loaded ? <SkeletonImage size={size} /> : null}
      <Image
        testID="food-image"
        source={{ uri: resolveUri(uri) }}
        accessibilityLabel={label}
        accessibilityRole="image"
        resizeMode="cover"
        style={[
          styles.fill,
          !loaded && styles.hidden,
          desaturated && styles.dimmed,
        ]}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </View>
  );
}
