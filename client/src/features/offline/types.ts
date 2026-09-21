export interface ConnectivitySnapshot {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}

export interface OfflineState {
  isOffline: boolean;
  isPending: boolean;
  isBlocked: boolean;
  isChecking: boolean;
  retry: () => Promise<boolean>;
}
