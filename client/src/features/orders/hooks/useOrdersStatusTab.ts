import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { FlatList } from 'react-native';
import { useFocusEffect } from 'expo-router';

import type { StatusTab } from '../types';

export function useOrdersStatusTab(): {
  statusTab: StatusTab;
  setStatusTab: (tab: StatusTab) => void;
  listRef: RefObject<FlatList | null>;
} {
  const [statusTab, setStatusTab] = useState<StatusTab>('ongoing');

  const listRef = useRef<FlatList>(null);

  useFocusEffect(
    useCallback(() => {
      setStatusTab('ongoing');
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }, []),
  );

  return { statusTab, setStatusTab, listRef };
}
