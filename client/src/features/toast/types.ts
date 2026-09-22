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
}

export interface ToastOptions {
  header?: string;
  type?: ToastType;
  duration?: number;
}

export interface ToastContextValue {
  show: (message: string, options?: ToastOptions) => void;
  dismiss: () => void;
}
