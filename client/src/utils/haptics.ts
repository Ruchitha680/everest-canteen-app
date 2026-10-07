import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function hapticsSupported(): boolean {
  return Platform.OS === 'android';
}

export const haptics = {
  light(): void {
    if (hapticsSupported()) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  },
  medium(): void {
    if (hapticsSupported()) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  },
  success(): void {
    if (hapticsSupported()) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  },
  warning(): void {
    if (hapticsSupported()) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  },
} as const;
