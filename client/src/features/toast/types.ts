export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastProps {
  header: string;
  message: string;
  type?: ToastType;
  duration?: number;
  testID?: string;
  onDismiss?: () => void;
}

export interface ToastMessage {
  id: string;
  message: string;
  header?: string;
  type?: ToastType;
  duration?: number;
  /** When set, `show` with the same key updates the active (or queued) toast instead of adding a new one. */
  mergeKey?: string;
}

export interface ToastOptions {
  header?: string;
  type?: ToastType;
  duration?: number;
  /** When set, `show` with the same key updates the active (or queued) toast instead of adding a new one. */
  mergeKey?: string;
}

export interface ToastContextValue {
  /**
   * Displays a toast. Returns `true` when the message was merged into an
   * existing toast carrying the same `mergeKey` (no new toast shown).
   */
  show: (message: string, options?: ToastOptions) => boolean;
  /** Hides the current toast. Pass a `mergeKey` to also drop queued toasts with that key. */
  dismiss: (mergeKey?: string) => void;
  /** Returns `true` while a toast with the given `mergeKey` is showing or queued. */
  isActive: (mergeKey: string) => boolean;
}
