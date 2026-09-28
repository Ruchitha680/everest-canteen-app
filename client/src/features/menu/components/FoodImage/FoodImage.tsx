import { useCallback, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import Constants from 'expo-constants';

import localAssets from '../../data/foodImageAssets';
import { SkeletonImage } from '../SkeletonImage/SkeletonImage';
import { createStyles } from './FoodImage.styles';

interface FoodImageProps {
  uri: string | null;
  label: string;
  desaturated?: boolean;
}

const FALLBACK_ORIGIN = 'http://localhost:8081';

function resolveLocalAsset(uri: string): ImageSourcePropType | null {
  if (Platform.OS === 'web' || !uri.startsWith('/')) {
    return null;
  }
  return localAssets[uri] ?? null;
}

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

export function FoodImage({ uri, label, desaturated }: FoodImageProps) {
  const styles = createStyles();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const onLoad = useCallback(() => setLoaded(true), []);
  const onError = useCallback(() => setFailed(true), []);

  if (!uri || failed) {
    return <SkeletonImage desaturated={desaturated} missing />;
  }

  const localSource = resolveLocalAsset(uri);

  return (
    <View style={StyleSheet.absoluteFill}>
      {!loaded ? <SkeletonImage /> : null}
      <Image
        testID="food-image"
        source={localSource ?? { uri: resolveUri(uri) }}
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
