export interface ToastMessage {
  id: string;
  message: string;
  duration?: number;
}

export interface ToastContextValue {
  show: (message: string, duration?: number) => void;
  dismiss: () => void;
}
