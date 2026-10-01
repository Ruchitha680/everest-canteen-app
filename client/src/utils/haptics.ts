import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Thin wrapper so call sites read as intent rather than API calls, and so Web
 * stays quiet: there is no haptic hardware there, and `expo-haptics` would be a
 * no-op that still costs a module load and a promise per interaction.
 *
 * The platform is read on each call rather than cached at import time, so the
 * check cannot go stale.
 */

export function hapticsSupported(): boolean {
  return Platform.OS === 'android';
}

export const haptics = {
  /** A confirmed action, such as adding an item to the cart. */
  light(): void {
    if (hapticsSupported()) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  },
  /** A deliberate, larger change, such as removing a whole cart line. */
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
