import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import type { StatusTab } from '../types';

export function useOrdersStatusTab(): {
  statusTab: StatusTab;
  setStatusTab: (tab: StatusTab) => void;
} {
  const [statusTab, setStatusTab] = useState<StatusTab>('ongoing');

  const { tab: viewCartTab } = useLocalSearchParams<{ tab?: string }>();

  useFocusEffect(
    useCallback(() => {
      if (viewCartTab === 'ongoing') {
        setStatusTab('ongoing');
      }
    }, [viewCartTab]),
  );

  return { statusTab, setStatusTab };
}
