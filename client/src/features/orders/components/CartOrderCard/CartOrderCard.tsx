import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo, useState } from 'react';

import { Pressable, View } from 'react-native';

import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { MaterialIcons } from '@expo/vector-icons';

import { InlineWarning } from '../../../../components/InlineWarning/InlineWarning';

import strings from '../../../../constants/strings.json';

import { motion } from '../../../../theme/motion';

import { useResponsive } from '../../../../utils/responsive';

import { useCart } from '../../../cart/context/CartContext';

import type { CartLine, CartTotals } from '../../types';

import { useTheme } from '../../../../theme/ThemeProvider';

import { CartLineRow } from '../CartLineRow/CartLineRow';

import { CartSalesFooter } from '../CartSalesFooter/CartSalesFooter';

import { CustomizeOrderDialog } from '../CustomizeOrderDialog/CustomizeOrderDialog';

import { CartRowShell } from './CartRowShell';

import { createStyles } from './CartOrderCard.styles';

interface CartOrderCardProps {
  lines: CartLine[];
  totals: CartTotals;
  isCompact: boolean;
  onAddMoreItems?: () => void;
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
  onAddMoreItems,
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

  const cart = useCart();

  const hasRequest = cart.cookingRequest.trim().length > 0;

  const [customizeOpen, setCustomizeOpen] = useState(false);

  return (
    <View>
      <View style={styles.rows}>
        {rows.map((row) => (
          <CartRowShell
            key={row.line.id}
            removing={row.ghost}
            onCollapsed={() => dropGhost(row.line.id)}
          >
            <View
              testID={`cart-product-card-${row.line.id}`}
              style={styles.productCard}
            >
              <CartLineRow item={row.line} />
            </View>
          </CartRowShell>
        ))}
      </View>

      {warningLines.length > 0 ? (
        <View style={styles.warningList}>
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
        </View>
      ) : null}

      <View style={styles.actionsRow} testID="cart-action-row">
        <Pressable
          testID="checkout-add-more-items"
          onPress={onAddMoreItems}
          accessibilityRole="button"
          accessibilityLabel={strings.checkout.addMoreItemsAccessibilityLabel}
          style={styles.addMoreButton}
          hitSlop={8}
        >
          <MaterialIcons name="add" size={18} color={theme.colors.heading} />

          <Text style={styles.addMoreLabel} numberOfLines={1}>
            {strings.checkout.addMoreItems}
          </Text>
        </Pressable>

        <Pressable
          testID="cart-edit-note-action"
          onPress={() => setCustomizeOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={
            hasRequest
              ? strings.orders.editCookingRequestAccessibilityLabel
              : strings.checkout.addNoteAccessibilityLabel
          }
          style={styles.noteButton}
          hitSlop={8}
        >
          <MaterialIcons name="notes" size={14} color={theme.colors.heading} />

          <Text style={styles.noteLabel} numberOfLines={1}>
            {hasRequest
              ? strings.orders.editNoteAction
              : strings.checkout.addNote}
          </Text>
        </Pressable>
      </View>

      {hasRequest ? (
        <View testID="cart-cooking-request" style={styles.noteCard}>
          <Text style={styles.noteHeading}>
            {strings.orders.noteToKitchenHeading}
          </Text>
          <Text style={styles.noteText}>{cart.cookingRequest}</Text>
          <Pressable
            testID="cart-edit-cooking-request"
            onPress={() => setCustomizeOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={
              strings.orders.editCookingRequestAccessibilityLabel
            }
            style={styles.noteEditButton}
            hitSlop={8}
          >
            <Text style={styles.noteEditLabel}>
              {strings.orders.editNoteAction}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <CartSalesFooter totals={totals} isCompact={isCompact} />

      {customizeOpen ? (
        <CustomizeOrderDialog
          visible
          initialValue={cart.cookingRequest}
          onSave={(text) => {
            cart.setCookingRequest(text);
            setCustomizeOpen(false);
          }}
          onCancel={() => setCustomizeOpen(false)}
        />
      ) : null}
    </View>
  );
}
