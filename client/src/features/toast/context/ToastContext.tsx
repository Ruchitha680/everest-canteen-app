import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { ToastContextValue, ToastMessage } from '../types';
import { Toast } from '../components/Toast/Toast';

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const DEFAULT_TOAST_DURATION_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ToastMessage | null>(null);
  const queueRef = useRef<ToastMessage[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasCurrentRef = useRef(false);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    hasCurrentRef.current = false;
    setCurrent(null);
  }, []);

  const processQueue = useCallback(() => {
    const next = queueRef.current.shift();
    if (!next) {
      hasCurrentRef.current = false;
      setCurrent(null);
      return;
    }
    setCurrent(next);
    const duration = next.duration ?? DEFAULT_TOAST_DURATION_MS;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      processQueue();
    }, duration);
  }, []);

  const show = useCallback(
    (message: string, duration?: number) => {
      const toast: ToastMessage = {
        id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message,
        duration,
      };

      if (hasCurrentRef.current) {
        queueRef.current.push(toast);
        return;
      }

      hasCurrentRef.current = true;
      setCurrent(toast);
      const ms = duration ?? DEFAULT_TOAST_DURATION_MS;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        processQueue();
      }, ms);
    },
    [processQueue],
  );

  const value = useMemo<ToastContextValue>(
    () => ({ show, dismiss }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {current ? (
        <Toast
          message={current.message}
          onDismiss={dismiss}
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
