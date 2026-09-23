import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Remembers the in-flight Razorpay checkout so a payment whose confirmation
 * step was dropped can be reconciled later.
 *
 * Why this exists: on mobile web / iOS Safari the Razorpay checkout.js handler
 * is frequently lost when a UPI redirect circles out to an external UPI app and
 * back — the original page either reloads or its JavaScript context was
 * backgrounded. The customer is charged but the confirm step never runs, so the
 * order is only created if the webhook happens to arrive. Persisting the
 * razorpayOrderId means the next app mount / tab-visible event can ask the
 * server to resolve the payment (which creates the order when paid).
 *
 * Web uses sessionStorage so it survives same-tab reloads (exactly the UPI
 * redirect case) without leaking across tabs; native uses AsyncStorage.
 */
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
  } catch {
    // Storage is best-effort: recovery simply will not be available when it is
    // blocked (private mode / quota). Never fail the checkout over this.
  }
}

export async function clearPendingPayment(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      window.sessionStorage.removeItem(WEB_KEY);
    } else {
      await AsyncStorage.removeItem(NATIVE_KEY);
    }
  } catch {
    // Best-effort.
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
