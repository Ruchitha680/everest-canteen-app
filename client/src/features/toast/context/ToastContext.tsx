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
  const activeRef = useRef<ToastMessage | null>(null);

  const advance = useCallback(() => {
    const next = queueRef.current.shift();
    if (!next) {
      activeRef.current = null;
      hasCurrentRef.current = false;
      setCurrent(null);
      return;
    }
    activeRef.current = next;
    setCurrent(next);
  }, []);

  const dismiss = useCallback((mergeKey?: string) => {
    if (mergeKey) {
      queueRef.current = queueRef.current.filter(
        (queued) => queued.mergeKey !== mergeKey,
      );
      const active = activeRef.current;
      if (active?.mergeKey === mergeKey) {
        activeRef.current = null;
        hasCurrentRef.current = false;
        setCurrent(null);
      }
      return;
    }

    activeRef.current = null;
    hasCurrentRef.current = false;
    setCurrent(null);
  }, []);

  const show = useCallback(
    (message: string, options?: ToastOptions): boolean => {
      const mergeKey = options?.mergeKey;

      if (mergeKey) {
        const active = activeRef.current;
        if (active?.mergeKey === mergeKey) {
          activeRef.current = {
            ...active,
            message,
            header: options?.header ?? active.header,
            type: options?.type ?? active.type,
            icon: options?.icon ?? active.icon,
            duration: options?.duration ?? active.duration,
          };
          setCurrent(activeRef.current);
          return true;
        }

        const queuedIndex = queueRef.current.findIndex(
          (queued) => queued.mergeKey === mergeKey,
        );
        if (queuedIndex !== -1) {
          const queued = queueRef.current[queuedIndex]!;
          queueRef.current[queuedIndex] = {
            ...queued,
            message,
            header: options?.header ?? queued.header,
            type: options?.type ?? queued.type,
            icon: options?.icon ?? queued.icon,
            duration: options?.duration ?? queued.duration,
          };
          return true;
        }
      }

      const toast: ToastMessage = {
        id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message,
        header: options?.header,
        type: options?.type,
        icon: options?.icon,
        duration: options?.duration,
        mergeKey,
      };

      if (hasCurrentRef.current) {
        queueRef.current.push(toast);
        return false;
      }

      activeRef.current = toast;
      hasCurrentRef.current = true;
      setCurrent(toast);
      return false;
    },
    [],
  );

  const isActive = useCallback((mergeKey: string): boolean => {
    return (
      activeRef.current?.mergeKey === mergeKey ||
      queueRef.current.some((queued) => queued.mergeKey === mergeKey)
    );
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ show, dismiss, isActive }),
    [show, dismiss, isActive],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {current ? (
        <Toast
          header={current.header ?? 'Notice'}
          message={current.message}
          type={current.type ?? 'info'}
          icon={current.icon}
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
