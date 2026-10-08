import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { InlineWarning } from '../../../../components/InlineWarning/InlineWarning';
import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useResponsive } from '../../../../utils/responsive';
import type { CartLine, CartTotals } from '../../types';
import { useTheme } from '../../../../theme/ThemeProvider';
import { CartLineRow } from '../CartLineRow/CartLineRow';
import { CartSalesFooter } from '../CartSalesFooter/CartSalesFooter';
import { CartRowShell } from './CartRowShell';
import { createStyles } from './CartOrderCard.styles';

interface CartOrderCardProps {
  lines: CartLine[];
  totals: CartTotals;
  isCompact: boolean;
}

interface GhostLine {
  line: CartLine;
  index: number;
}

interface CartRow {
  line: CartLine;
  ghost: boolean;
}

export function CartOrderCard({
  lines,
  totals,
  isCompact,
}: CartOrderCardProps) {
  const theme = useTheme();
  const responsive = useResponsive();

  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.scale],
  );

  const [prevLines, setPrevLines] = useState(lines);
  const [ghosts, setGhosts] = useState<GhostLine[]>([]);

  if (prevLines !== lines) {
    const currentIds = new Set(lines.map((line) => line.id));
    const removed = prevLines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => !currentIds.has(line.id));
    const kept = ghosts.filter((ghost) => !currentIds.has(ghost.line.id));
    const additions = removed.filter(
      ({ line }) => !kept.some((ghost) => ghost.line.id === line.id),
    );
    setPrevLines(lines);
    if (kept.length > 0 || additions.length > 0) {
      setGhosts([...kept, ...additions]);
    }
  }

  const dropGhost = (lineId: string) => {
    setGhosts((existing) => {
      if (!existing.some((ghost) => ghost.line.id === lineId)) {
        return existing;
      }
      return existing.filter((ghost) => ghost.line.id !== lineId);
    });
  };

  const rows = useMemo<CartRow[]>(() => {
    const merged: CartRow[] = lines.map((line) => ({
      line,
      ghost: false,
    }));

    [...ghosts]
      .sort((a, b) => a.index - b.index)
      .forEach(({ line, index }) => {
        merged.splice(Math.min(index, merged.length), 0, {
          line,
          ghost: true,
        });
      });

    return merged;
  }, [lines, ghosts]);

  const warningLines = useMemo(
    () => lines.filter((line) => line.isBelowMinimum),
    [lines],
  );

  return (
    <View style={styles.card}>
      {rows.map((row) => (
        <CartRowShell
          key={row.line.id}
          removing={row.ghost}
          onCollapsed={() => dropGhost(row.line.id)}
        >
          <CartLineRow item={row.line} />
        </CartRowShell>
      ))}

      {warningLines.map((line) => (
        <Animated.View key={`warn-${line.id}`} style={styles.warningRow}>
          <Animated.View
            entering={FadeIn.duration(motion.duration.short4)}
            exiting={FadeOut.duration(motion.transition.crossFade.exit)}
          >
            <InlineWarning
              message={strings.realtimeSync.minQuantityWarning
                .replace('{itemName}', line.name)
                .replace('{minQty}', String(line.requiredMinimum))}
              testID={`warning-${line.id}`}
            />
          </Animated.View>
        </Animated.View>
      ))}

      <CartSalesFooter totals={totals} isCompact={isCompact} />
    </View>
  );
}
