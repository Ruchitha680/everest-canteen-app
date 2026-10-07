import { View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { RESOLVED_TAB_ID } from '../../types';
import { ActionErrorRow } from './ActionErrorRow';

interface TicketsEmptyStateProps {
  actionError: string | null;
  query: string;
  selectedStatusId: string;
}

export function TicketsEmptyState({
  actionError,
  query,
  selectedStatusId,
}: TicketsEmptyStateProps) {
  const isSearching = query.length > 0;

  return (
    <View>
      {actionError !== null ? <ActionErrorRow message={actionError} /> : null}

      <CenteredState
        emoji={isSearching ? '🔍' : strings.tickets.emptyEmoji}
        message={
          isSearching
            ? strings.tickets.searchNoResults
            : selectedStatusId === RESOLVED_TAB_ID
              ? strings.tickets.emptyResolvedMessage
              : strings.tickets.emptyOpenMessage
        }
        testID={isSearching ? 'search-empty-state' : 'empty-category-state'}
      />
    </View>
  );
}
