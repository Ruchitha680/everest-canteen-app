import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { Platform } from 'react-native';
import { apiBaseUrl } from '../../../services/registrationApi';

const REACHABILITY_TIMEOUT_MS = 4000;
const REACHABILITY_RETRY_MS = 5000;
const REACHABILITY_STABLE_MS = 60000;

export function configureReachability(): void {
  NetInfo.configure({
    reachabilityRequestTimeout: REACHABILITY_TIMEOUT_MS,
    reachabilityShortTimeout: REACHABILITY_RETRY_MS,
    reachabilityLongTimeout: REACHABILITY_STABLE_MS,
    reachabilityTest: async () => true,
  });
}

function isDefinitivelyOffline(state: NetInfoState): boolean {
  return state.isConnected === false || state.isInternetReachable === false;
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
  const netInfoState = await NetInfo.refresh();
  if (isDefinitivelyOffline(netInfoState)) {
    return false;
  }
  return pingApi(REACHABILITY_TIMEOUT_MS);
}
