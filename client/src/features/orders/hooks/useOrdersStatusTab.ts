import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { ScrollView } from 'react-native';
import { useFocusEffect } from 'expo-router';

import type { StatusTab } from '../types';

export function useOrdersStatusTab(): {
  statusTab: StatusTab;
  setStatusTab: (tab: StatusTab) => void;
  listRef: RefObject<ScrollView | null>;
} {
  const [statusTab, setStatusTab] = useState<StatusTab>('ongoing');

  const listRef = useRef<ScrollView>(null);

  useFocusEffect(
    useCallback(() => {
      setStatusTab('ongoing');
      listRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  return { statusTab, setStatusTab, listRef };
}
