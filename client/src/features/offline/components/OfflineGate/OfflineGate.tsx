import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import {
  BackHandler,
  Platform,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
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
  const { isBlocked } = useOffline();
  const styles = useMemo(() => createStyles(), []);

  useEffect(() => {
    if (!isBlocked || Platform.OS !== 'android') {
      return undefined;
    }
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true,
    );
    return () => {
      subscription.remove();
    };
  }, [isBlocked]);

  return (
    <View style={[styles.container, style]}>
      {children}
      {isBlocked ? (
        <View style={styles.overlay}>
          <OfflineScreen />
        </View>
      ) : null}
    </View>
  );
}
