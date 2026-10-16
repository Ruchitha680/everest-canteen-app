import AsyncStorage from '@react-native-async-storage/async-storage';

import type { FeatureFlags } from './featureFlagsApi';
import { logger } from '../../utils/logger';

export const FEATURE_FLAGS_STORAGE_KEY = 'feature.flags.v1';

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  refundFeature: false,
};

function coerceFlags(value: unknown): FeatureFlags | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  return {
    refundFeature: record.refundFeature === true,
  };
}

export async function loadFeatureFlags(): Promise<FeatureFlags | null> {
  try {
    const raw = await AsyncStorage.getItem(FEATURE_FLAGS_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    return coerceFlags(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveFeatureFlags(flags: FeatureFlags): Promise<void> {
  try {
    await AsyncStorage.setItem(
      FEATURE_FLAGS_STORAGE_KEY,
      JSON.stringify(flags),
    );
  } catch (error) {
    logger.warn(
      `Feature flags write failed for "${FEATURE_FLAGS_STORAGE_KEY}"`,
      error,
    );
  }
}
