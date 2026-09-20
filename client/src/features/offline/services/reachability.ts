import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { Platform } from 'react-native';
import { apiBaseUrl } from '../../../services/registrationApi';

const REACHABILITY_TIMEOUT_MS = 4000;

function isPositiveReading(state: NetInfoState): boolean {
  if (state.isConnected === false || state.isInternetReachable === false) {
    return false;
  }
  return state.isConnected === true;
}

async function pingApi(timeoutMs: number): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(apiBaseUrl(), {
      method: 'GET',
      ...(Platform.OS === 'web' ? { mode: 'no-cors' as RequestMode } : {}),
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkReachability(): Promise<boolean> {
  const [netInfoState, pingReachable] = await Promise.all([
    NetInfo.refresh(),
    pingApi(REACHABILITY_TIMEOUT_MS),
  ]);
  return isPositiveReading(netInfoState) || pingReachable;
}
