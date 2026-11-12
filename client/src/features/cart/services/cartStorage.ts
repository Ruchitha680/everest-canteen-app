import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { CartQuantities } from '../context/CartContext';
import { logger } from '../../../utils/logger';

function storageKey(userId: string | null): string {
  return userId ? `cart:${userId}` : 'cart:guest';
}

export const MAX_COOKING_REQUEST_LENGTH = 200;

function cookingRequestStorageKey(userId: string | null): string {
  return userId ? `cartCookingRequest:${userId}` : 'cartCookingRequest:guest';
}

function normalizeCookingRequest(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_COOKING_REQUEST_LENGTH
    ? trimmed
    : null;
}

export function isValidCartQuantities(value: unknown): value is CartQuantities {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every(
    (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0,
  );
}

export async function loadCartQuantities(
  userId: string | null,
): Promise<CartQuantities> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (raw === null) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    return isValidCartQuantities(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveCartQuantities(
  userId: string | null,
  quantities: CartQuantities,
): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(quantities));
  } catch (error) {
    logger.warn(`Cart write failed for "${storageKey(userId)}"`, error);
  }
}

export async function clearCartQuantities(
  userId: string | null,
): Promise<void> {
  try {
    await AsyncStorage.removeItem(storageKey(userId));
  } catch (error) {
    logger.warn(`Cart clear failed for "${storageKey(userId)}"`, error);
  }
}

export async function loadCookingRequest(
  userId: string | null,
): Promise<string> {
  try {
    const raw = await AsyncStorage.getItem(cookingRequestStorageKey(userId));
    if (raw === null) {
      return '';
    }
    return normalizeCookingRequest(JSON.parse(raw)) ?? '';
  } catch {
    return '';
  }
}

export async function saveCookingRequest(
  userId: string | null,
  request: string,
): Promise<void> {
  try {
    const normalized = normalizeCookingRequest(request);
    if (normalized === null) {
      await AsyncStorage.removeItem(cookingRequestStorageKey(userId));
      return;
    }
    await AsyncStorage.setItem(
      cookingRequestStorageKey(userId),
      JSON.stringify(normalized),
    );
  } catch (error) {
    logger.warn(
      `Cooking request write failed for "${cookingRequestStorageKey(userId)}"`,
      error,
    );
  }
}

function sweepFlagKey(userId: string | null): string {
  return `${storageKey(userId)}:seeded:sweep:v1`;
}

export async function hasSeededSweepRun(
  userId: string | null,
): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(sweepFlagKey(userId))) === '1';
  } catch {
    return false;
  }
}

export async function markSeededSweepRun(userId: string | null): Promise<void> {
  try {
    await AsyncStorage.setItem(sweepFlagKey(userId), '1');
  } catch (error) {
    logger.warn(
      `Seeded sweep flag write failed for "${sweepFlagKey(userId)}"`,
      error,
    );
  }
}

export function subscribeToCartStorage(
  userId: string | null,
  handler: () => void,
): () => void {
  if (Platform.OS !== 'web') {
    return () => undefined;
  }
  const cartKey = storageKey(userId);
  const requestKey = cookingRequestStorageKey(userId);
  const listener = (event: StorageEvent) => {
    if (
      event.key === cartKey ||
      event.key === requestKey ||
      event.key === null
    ) {
      handler();
    }
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
