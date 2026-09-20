export interface ConnectivitySnapshot {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}

export interface OfflineState {
  isOffline: boolean;
  isChecking: boolean;
  retry: () => Promise<void>;
}
