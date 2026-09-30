import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import {
  BackHandler,
  Platform,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LoadingScreen } from '../../../../components/LoadingScreen/LoadingScreen';
import { useOffline } from '../../context/OfflineContext';
import { OfflineScreen } from '../OfflineScreen/OfflineScreen';
import { createStyles } from './OfflineGate.styles';

export function OfflineGate({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { isPending, isOffline } = useOffline();
  const styles = useMemo(() => createStyles(), []);

  const gateOffline = isOffline && !isPending;

  useEffect(() => {
    if (!gateOffline || Platform.OS !== 'android') {
      return undefined;
    }
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true,
    );
    return () => {
      subscription.remove();
    };
  }, [gateOffline]);

  return (
    <View style={[styles.container, style]}>
      {isPending ? <LoadingScreen /> : children}
      {gateOffline ? (
        <View style={styles.overlay}>
          <OfflineScreen />
        </View>
      ) : null}
    </View>
  );
}
