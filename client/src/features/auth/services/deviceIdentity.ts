import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const DEVICE_ID_KEY = 'everest.deviceId';

function readFromLocalStorage(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(DEVICE_ID_KEY);
  } catch {
    return null;
  }
}

function writeToLocalStorage(value: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(DEVICE_ID_KEY, value);
  } catch {
    // ignore
  }
}

function generateDeviceId(): string {
  try {
    if (
      typeof crypto !== 'undefined' &&
      typeof crypto.randomUUID === 'function'
    ) {
      return crypto.randomUUID();
    }
  } catch {
    // ignore
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 15)}`;
}

export async function getDeviceId(): Promise<string> {
  if (Platform.OS === 'web') {
    const existing = readFromLocalStorage();
    if (existing) {
      return existing;
    }
    const fresh = generateDeviceId();
    writeToLocalStorage(fresh);
    return fresh;
  }
  const nativeExisting = await AsyncStorage.getItem(DEVICE_ID_KEY).catch(
    () => null,
  );
  if (nativeExisting) {
    return nativeExisting;
  }
  const nativeFresh = generateDeviceId();
  await AsyncStorage.setItem(DEVICE_ID_KEY, nativeFresh).catch(() => undefined);
  return nativeFresh;
}
