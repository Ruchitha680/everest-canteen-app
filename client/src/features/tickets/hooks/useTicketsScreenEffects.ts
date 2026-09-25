import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { ScrollView } from 'react-native';
import { Platform } from 'react-native';

import { OPEN_TAB_ID, RESOLVED_TAB_ID } from '../types';

interface NavigationLike {
  addListener: (event: 'focus' | 'blur', callback: () => void) => () => void;
}

export interface TicketsScreenEffectsOptions {
  navigation: NavigationLike;
  scrollRef: RefObject<ScrollView | null>;
  setQuery: (value: string) => void;
  selectedCategoryId: string;
  selectedStatusId: string;
  setSelectedStatusId: (value: string) => void;
  setDetailsTicketId: (ticketId: string | null) => void;
  deepLinkTicketId?: string;
  deepLinkTab?: string;
  dismissOverlays: () => void;
}

/**
 * Side effects bound to the Tickets screen lifecycle: scroll resets when the
 * filters change, resetting to the default Open tab on return, deep links from
 * a URL or a sibling web tab, and dismissing overlays on blur.
 */
export function useTicketsScreenEffects({
  navigation,
  scrollRef,
  setQuery,
  selectedCategoryId,
  selectedStatusId,
  setSelectedStatusId,
  setDetailsTicketId,
  deepLinkTicketId,
  deepLinkTab,
  dismissOverlays,
}: TicketsScreenEffectsOptions) {
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [selectedStatusId, selectedCategoryId, scrollRef]);

  useEffect(
    () =>
      navigation.addListener('focus', () => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        // Returning to the screen (tabs keep it mounted) should always surface
        // the default Open tab rather than a previously-selected one.
        setSelectedStatusId(OPEN_TAB_ID);
      }),
    [navigation, scrollRef, setSelectedStatusId],
  );

  useEffect(
    () => navigation.addListener('blur', dismissOverlays),
    [navigation, dismissOverlays],
  );

  useEffect(() => {
    setQuery('');
  }, [selectedCategoryId, selectedStatusId, setQuery]);

  useEffect(() => {
    if (typeof deepLinkTicketId === 'string' && deepLinkTicketId.length > 0) {
      setDetailsTicketId(deepLinkTicketId);
    }
  }, [deepLinkTicketId, setDetailsTicketId]);

  useEffect(() => {
    if (deepLinkTab === RESOLVED_TAB_ID) {
      setSelectedStatusId(RESOLVED_TAB_ID);
    }
  }, [deepLinkTab, setSelectedStatusId]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return undefined;
    }

    const onMessage = (event: MessageEvent): void => {
      const { type, ticketId: eventTicketId } = event.data ?? {};

      if (type === 'OPEN_TICKET' && typeof eventTicketId === 'string') {
        setDetailsTicketId(eventTicketId);
      }
    };

    window.addEventListener('message', onMessage);

    return () => {
      window.removeEventListener('message', onMessage);
    };
  }, [setDetailsTicketId]);
}
