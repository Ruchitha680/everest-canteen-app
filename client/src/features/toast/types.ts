export type ToastType = 'success' | 'error' | 'info' | 'warning';
export type ToastIcon = ToastType | 'delete';

export interface ToastProps {
  header: string;
  message: string;
  type?: ToastType;
  icon?: ToastIcon;
  duration?: number;
  testID?: string;
  onDismiss?: () => void;
}

export interface ToastMessage {
  id: string;
  message: string;
  header?: string;
  type?: ToastType;
  icon?: ToastIcon;
  duration?: number;
  mergeKey?: string;
}

export interface ToastOptions {
  header?: string;
  type?: ToastType;
  icon?: ToastIcon;
  duration?: number;
  mergeKey?: string;
}

export interface ToastContextValue {
  show: (message: string, options?: ToastOptions) => boolean;
  dismiss: (mergeKey?: string) => void;
  isActive: (mergeKey: string) => boolean;
}
