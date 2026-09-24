import { useEffect, useRef } from 'react';
import { useIsFocused } from 'expo-router';

import type { MenuItem } from '../../menu/types';
import { useCart } from '../../cart/context/CartContext';
import { useToast } from '../../toast/context/ToastContext';
import strings from '../../../constants/strings.json';
import type { StatusTab } from '../types';

export const REMOVAL_MERGE_KEY = 'item-removal';

function formatRemovalMessage(hidden: string[], deleted: string[]): string {
  if (hidden.length === 0 && deleted.length === 0) {
    return '';
  }

  const namesStr = [...hidden, ...deleted].join(', ');

  if (hidden.length > 0 && deleted.length > 0) {
    return strings.orders.itemsHidden.replace('{names}', namesStr);
  }

  if (deleted.length > 0) {
    return deleted.length === 1
      ? strings.orders.itemDeleted.replace('{name}', deleted[0]!)
      : strings.orders.itemsDeleted.replace('{names}', namesStr);
  }

  return hidden.length === 1
    ? strings.orders.itemHidden.replace('{name}', hidden[0]!)
    : strings.orders.itemsHidden.replace('{names}', namesStr);
}

export function useOrderRemovalToast({
  items,
  statusTab,
}: {
  items: MenuItem[];
  statusTab: StatusTab;
}): void {
  const cart = useCart();
  const toast = useToast();
  const isFocused = useIsFocused();
  const prevItemsRef = useRef<
    Map<string, { name: string; isAvailable: boolean }>
  >(new Map());
  const episodeNamesRef = useRef<{ hidden: string[]; deleted: string[] }>({
    hidden: [],
    deleted: [],
  });

  useEffect(() => {
    if (isFocused && statusTab === 'ongoing') {
      const prevItems = prevItemsRef.current;
      const cartItemIds = Object.keys(cart.quantities).filter(
        (id) => (cart.quantities[id] ?? 0) > 0,
      );

      const hiddenNames: string[] = [];
      const deletedNames: string[] = [];

      for (const itemId of cartItemIds) {
        const current = items.find((i) => i.id === itemId);
        const prev = prevItems.get(itemId);

        const isDeleted = !current;
        const isHidden = current !== undefined && !current.isAvailable;

        if (isDeleted) {
          deletedNames.push(prev?.name ?? itemId);
          cart.remove(itemId);
        } else if (isHidden) {
          hiddenNames.push(current!.name);
          cart.remove(itemId);
        }
      }

      const removedNames = [...hiddenNames, ...deletedNames];

      if (removedNames.length > 0) {
        const previous = episodeNamesRef.current;
        const inSession = toast.isActive(REMOVAL_MERGE_KEY);
        const episodeHidden = inSession
          ? [...previous.hidden, ...hiddenNames]
          : hiddenNames;
        const episodeDeleted = inSession
          ? [...previous.deleted, ...deletedNames]
          : deletedNames;
        const msg = formatRemovalMessage(episodeHidden, episodeDeleted);

        toast.show(msg, {
          mergeKey: REMOVAL_MERGE_KEY,
          header: strings.orders.removedHeader,
          type: 'error',
        });

        episodeNamesRef.current = {
          hidden: episodeHidden,
          deleted: episodeDeleted,
        };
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
  }, [items, cart, isFocused, statusTab]);

  useEffect(() => {
    if (statusTab !== 'ongoing') {
      episodeNamesRef.current = { hidden: [], deleted: [] };
      toast.dismiss(REMOVAL_MERGE_KEY);
    }
  }, [statusTab, toast]);
}
