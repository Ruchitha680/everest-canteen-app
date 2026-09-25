import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

import type { TooltipStyles } from '../Tooltip.styles';
import type { VerticalSide } from '../positioning';
import { TooltipOverlay } from '../TooltipOverlay';

export interface TooltipEntry {
  id: string;
  content: string;
  styles: TooltipStyles;
  textStyle?: StyleProp<TextStyle> | undefined;
  placement: VerticalSide;
  maxWidth?: number;
  triggerRef: React.RefObject<unknown> | React.MutableRefObject<unknown>;
}

interface TooltipHostContextValue {
  register: (entry: TooltipEntry) => void;
  unregister: (id: string) => void;
  isBubbleHovered: (id: string) => boolean;
  setBubbleHovered: (id: string, hovered: boolean) => void;
}

const TooltipHostContext = createContext<TooltipHostContextValue | null>(null);

export function TooltipHostProvider({ children }: { children: ReactNode }) {
  const entriesRef = useRef<Map<string, TooltipEntry>>(new Map());
  const bubbleHoveredRef = useRef<Set<string>>(new Set());
  const [, force] = useState(0);

  const commit = useCallback(() => force((n) => n + 1), []);

  const register = useCallback(
    (entry: TooltipEntry) => {
      entriesRef.current.set(entry.id, entry);
      commit();
    },
    [commit],
  );

  const unregister = useCallback(
    (id: string) => {
      if (entriesRef.current.delete(id)) {
        commit();
      }
    },
    [commit],
  );

  const isBubbleHovered = useCallback(
    (id: string) => bubbleHoveredRef.current.has(id),
    [],
  );

  const setBubbleHovered = useCallback(
    (id: string, hovered: boolean) => {
      const changed = hovered
        ? bubbleHoveredRef.current.add(id)
        : bubbleHoveredRef.current.delete(id);

      if (changed) {
        commit();
      }
    },
    [commit],
  );

  const value = useMemo<TooltipHostContextValue>(
    () => ({
      register,
      unregister,
      isBubbleHovered,
      setBubbleHovered,
    }),
    [register, unregister, isBubbleHovered, setBubbleHovered],
  );

  return (
    <TooltipHostContext.Provider value={value}>
      {children}
      <TooltipOverlay entries={Array.from(entriesRef.current.values())} />
    </TooltipHostContext.Provider>
  );
}

export function useTooltipHost(): TooltipHostContextValue {
  const ctx = useContext(TooltipHostContext);

  if (ctx) {
    return ctx;
  }

  return {
    register: () => undefined,
    unregister: () => undefined,
    isBubbleHovered: () => false,
    setBubbleHovered: () => undefined,
  };
}
