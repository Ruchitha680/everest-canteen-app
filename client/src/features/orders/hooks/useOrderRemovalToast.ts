import { useEffect, useRef } from 'react';
import { useIsFocused } from 'expo-router';

import type { MenuItem } from '../../menu/types';
import { useCart } from '../../cart/context/CartContext';
import { useToast } from '../../toast/context/ToastContext';
import strings from '../../../constants/strings.json';

export const REMOVAL_MERGE_KEY = 'item-removal';

function formatRemovalMessage(deleted: string[]): string {
  if (deleted.length === 0) {
    return '';
  }

  const namesStr = deleted.join(', ');

  return deleted.length === 1
    ? strings.orders.itemDeleted.replace('{name}', deleted[0]!)
    : strings.orders.itemsDeleted.replace('{names}', namesStr);
}

export function useOrderRemovalToast({
  items,
  active,
}: {
  items: MenuItem[];
  active: boolean;
}): void {
  const cart = useCart();
  const toast = useToast();
  const isFocused = useIsFocused();
  const prevItemsRef = useRef<
    Map<string, { name: string; isAvailable: boolean }>
  >(new Map());
  const episodeNamesRef = useRef<string[]>([]);

  useEffect(() => {
    if (isFocused && active) {
      const prevItems = prevItemsRef.current;
      const cartItemIds = Object.keys(cart.quantities).filter(
        (id) => (cart.quantities[id] ?? 0) > 0,
      );

      const deletedNames: string[] = [];

      for (const itemId of cartItemIds) {
        const current = items.find((i) => i.id === itemId);
        const prev = prevItems.get(itemId);

        if (!current) {
          deletedNames.push(prev?.name ?? itemId);
          cart.remove(itemId);
        }
      }

      if (deletedNames.length > 0) {
        const inSession = toast.isActive(REMOVAL_MERGE_KEY);
        const episodeDeleted = inSession
          ? [...episodeNamesRef.current, ...deletedNames]
          : deletedNames;

        toast.show(formatRemovalMessage(episodeDeleted), {
          mergeKey: REMOVAL_MERGE_KEY,
          header: strings.orders.removedHeader,
          type: 'error',
        });

        episodeNamesRef.current = episodeDeleted;
      }

      const next = new Map<string, { name: string; isAvailable: boolean }>();

      for (const item of items) {
        const qty = cart.quantities[item.id] ?? 0;

        if (qty > 0) {
          next.set(item.id, {
            name: item.name,
            isAvailable: item.isAvailable,
          });
        }
      }

      prevItemsRef.current = next;
    }
  }, [items, cart, isFocused, active]);

  useEffect(() => {
    if (!active) {
      episodeNamesRef.current = [];
      toast.dismiss(REMOVAL_MERGE_KEY);
    }
  }, [active, toast]);
}
