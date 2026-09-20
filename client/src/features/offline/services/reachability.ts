import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { Platform } from 'react-native';
import { apiBaseUrl } from '../../../services/registrationApi';

const REACHABILITY_TIMEOUT_MS = 4000;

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

/**
 * Re-checks real connectivity. This is the definitive gate for the Try Again
 * button so retry only dismisses the Offline screen when the app is actually
 * reachable again.
 *
 * NetInfo alone is not trustworthy enough to call a retry a success:
 * `isConnected` can stay `true` on stale web pages, captive portals, or while
 * `isInternetReachable` is still `null` (unknown) — all of which would let the
 * user back into the app with no working network. We only fail fast when NetInfo
 * definitively reports offline; any positive outcome requires the backend probe
 * itself to succeed.
 */
export async function checkReachability(): Promise<boolean> {
  const netInfoState = await NetInfo.refresh();
  if (isDefinitivelyOffline(netInfoState)) {
    return false;
  }
  return pingApi(REACHABILITY_TIMEOUT_MS);
}
