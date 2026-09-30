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
    reachabilityTest: (response: Response) =>
      Promise.resolve(response.status < 500),
  });
}

export type ConnectivityVerdict = 'online' | 'offline' | 'unknown';

export function classifyNetInfoState(state: NetInfoState): ConnectivityVerdict {
  if (state.isConnected === false) {
    return 'offline';
  }
  if (state.isConnected === true && state.isInternetReachable === true) {
    return 'online';
  }
  return 'unknown';
}

function isDefinitivelyOffline(state: NetInfoState): boolean {
  return state.isConnected === false || state.isInternetReachable === false;
}

async function pingApi(timeoutMs: number): Promise<boolean> {
  const baseUrl = apiBaseUrl();
  if (baseUrl === '') {
    return false;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(baseUrl, {
      method: 'GET',
      cache: 'no-store',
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

export async function verifyOnline(): Promise<boolean> {
  const netInfoState = await NetInfo.refresh();
  const verdict = classifyNetInfoState(netInfoState);
  if (verdict === 'offline') {
    return false;
  }
  return pingApi(REACHABILITY_TIMEOUT_MS);
}
