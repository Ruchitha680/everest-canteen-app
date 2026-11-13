import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import type { StatusTab } from '../types';

export function useOrdersStatusTab(): {
  statusTab: StatusTab;
  setStatusTab: (tab: StatusTab) => void;
} {
  const [statusTab, setStatusTab] = useState<StatusTab>('ongoing');

  useFocusEffect(
    useCallback(() => {
      setStatusTab('ongoing');
    }, []),
  );

  return { statusTab, setStatusTab };
}
