import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { logger } from '../../../utils/logger';

const WEB_KEY = 'everest-canteen.pendingPayment';
const NATIVE_KEY = 'everest-canteen.pendingPayment';

export async function storePendingPayment(
  razorpayOrderId: string,
): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      window.sessionStorage.setItem(WEB_KEY, razorpayOrderId);
    } else {
      await AsyncStorage.setItem(NATIVE_KEY, razorpayOrderId);
    }
  } catch (error) {
    logger.warn(`Pending payment write failed for "${NATIVE_KEY}"`, error);
  }
}

export async function clearPendingPayment(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      window.sessionStorage.removeItem(WEB_KEY);
    } else {
      await AsyncStorage.removeItem(NATIVE_KEY);
    }
  } catch (error) {
    logger.warn(`Pending payment clear failed for "${NATIVE_KEY}"`, error);
  }
}

export async function readPendingPayment(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return window.sessionStorage.getItem(WEB_KEY);
    }
    return await AsyncStorage.getItem(NATIVE_KEY);
  } catch {
    return null;
  }
}
