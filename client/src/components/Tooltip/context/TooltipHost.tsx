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
import { TooltipOverlay } from '../TooltipOverlay';

/** A tooltip waiting to be painted by the root-level overlay. */
export interface TooltipEntry {
  id: string;
  content: string;
  styles: TooltipStyles;
  textStyle?: StyleProp<TextStyle> | undefined;
  /** Ref to the trigger element, measured by the overlay to place the bubble. */
  triggerRef: React.RefObject<unknown> | React.MutableRefObject<unknown>;
}

interface TooltipHostContextValue {
  register: (entry: TooltipEntry) => void;
  unregister: (id: string) => void;
  isBubbleHovered: (id: string) => boolean;
  setBubbleHovered: (id: string, hovered: boolean) => void;
}

const TooltipHostContext = createContext<TooltipHostContextValue | null>(null);

/**
 * Rendered at the app root so tooltips paint in an overlay outside every card's
 * `overflow: hidden`, where they are never clipped.
 */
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
    () => ({ register, unregister, isBubbleHovered, setBubbleHovered }),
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
  // No host wired (e.g. isolated tests/screens outside the root): tooltips
  // degrade to rendering nothing rather than crashing.
  return {
    register: () => undefined,
    unregister: () => undefined,
    isBubbleHovered: () => false,
    setBubbleHovered: () => undefined,
  };
}
