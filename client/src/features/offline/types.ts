export interface ConnectivitySnapshot {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}

export interface OfflineState {
  isOffline: boolean;
  /** Latched once offline; cleared only by a successful Try Again retry. */
  isBlocked: boolean;
  isChecking: boolean;
  /**
   * Re-checks real reachability and reapplies it to the connection state.
   * Resolves the new online status so callers know whether the app should
   * re-enter.
   */
  retry: () => Promise<boolean>;
}
