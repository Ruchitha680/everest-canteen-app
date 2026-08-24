import { useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';

import { SkeletonImage } from '../SkeletonImage/SkeletonImage';
import { createStyles } from './FoodImage.styles';

interface FoodImageProps {
  uri: string | null;
  label: string;
  desaturated?: boolean;
}

const FALLBACK_ORIGIN = 'http://localhost:8081';

/**
 * Repo-relative public assets cannot be fetched by native Image components.
 * Derive the dev-server origin from the host the JS bundle itself came from
 * (Constants.hostUri mirrors it — e.g. 10.0.2.2:8081 on an emulator or the
 * LAN/tunnel host on devices); absolute/remote URIs pass through untouched.
 */
function resolveUri(uri: string): string {
  if (Platform.OS === 'web' || !uri.startsWith('/')) {
    return uri;
  }
  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const origin = hostUri
    ? (hostUri.includes('://') ? hostUri : `http://${hostUri}`).replace(
        /\/$/,
        '',
      )
    : FALLBACK_ORIGIN;
  return `${origin}${uri}`;
}

/**
 * Renders an item photo once loaded, falling back to the pulsing
 * SkeletonImage placeholder while loading or when the URI fails.
 * Fills its positioned parent.
 */
export function FoodImage({ uri, label, desaturated }: FoodImageProps) {
  const styles = createStyles();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return <SkeletonImage desaturated={desaturated} missing />;
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      {!loaded ? <SkeletonImage /> : null}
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
