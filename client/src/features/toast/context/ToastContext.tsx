import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { DEFAULT_TOAST_DURATION_MS } from '../constants';
import type { ToastContextValue, ToastMessage, ToastOptions } from '../types';
import { Toast } from '../components/Toast/Toast';

export { DEFAULT_TOAST_DURATION_MS };

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ToastMessage | null>(null);
  const queueRef = useRef<ToastMessage[]>([]);
  const hasCurrentRef = useRef(false);

  const advance = useCallback(() => {
    const next = queueRef.current.shift();
    if (!next) {
      hasCurrentRef.current = false;
      setCurrent(null);
      return;
    }
    setCurrent(next);
  }, []);

  const dismiss = useCallback(() => {
    hasCurrentRef.current = false;
    setCurrent(null);
  }, []);

  const show = useCallback((message: string, options?: ToastOptions) => {
    const toast: ToastMessage = {
      id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      message,
      header: options?.header,
      type: options?.type,
      duration: options?.duration,
    };

    if (hasCurrentRef.current) {
      queueRef.current.push(toast);
      return;
    }

    hasCurrentRef.current = true;
    setCurrent(toast);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ show, dismiss }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {current ? (
        <Toast
          header={current.header ?? 'Notice'}
          message={current.message}
          type={current.type ?? 'info'}
          duration={current.duration ?? DEFAULT_TOAST_DURATION_MS}
          onDismiss={advance}
          testID="global-toast"
        />
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error('useToast must be used inside a ToastProvider');
  }
  return value;
}
