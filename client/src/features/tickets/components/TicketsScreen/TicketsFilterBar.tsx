import { useMemo } from 'react';
import { View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { SearchInput } from '../../../menu/components/SearchInput/SearchInput';
import {
  SegmentedToggle,
  type SegmentedToggleOption,
} from '../../../../components/SegmentedToggle/SegmentedToggle';
import { createSegmentOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle.styles';
import {
  RESOLVED_TAB_ID,
  SELECTABLE_TICKET_CATEGORIES,
  STATUS_TABS,
} from '../../types';
import { TicketCategoryTabs } from '../TicketCategoryTabs/TicketCategoryTabs';
import { createStyles } from './TicketsFilterBar.styles';

interface TicketsFilterBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  selectedStatusId: string;
  onStatusChange: (key: string) => void;
  selectedCategoryId: string;
  onCategoryChange: (categoryId: string) => void;
  isCompact: boolean;
}

export function TicketsFilterBar({
  query,
  onQueryChange,
  selectedStatusId,
  onStatusChange,
  selectedCategoryId,
  onCategoryChange,
  isCompact,
}: TicketsFilterBarProps) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact: isCompact }),
    [theme, isCompact],
  );
  const segmentStyles = useMemo(() => {
    const overrides = createSegmentOverrides(theme);
    return {
      ...overrides,
      track: [overrides.track, { backgroundColor: theme.colors.card }],
    };
  }, [theme]);

  const statusOptions = useMemo<SegmentedToggleOption[]>(
    () =>
      STATUS_TABS.map((tab) => ({
        key: tab.id,
        label:
          tab.id === RESOLVED_TAB_ID
            ? strings.tickets.resolvedTabLabel
            : strings.tickets.openTabLabel,
      })),
    [],
  );

  return (
    <View style={styles.listHeader}>
      <View style={styles.filterBarSticky}>
        <View style={styles.filterItem}>
          <SearchInput
            value={query}
            onChangeText={onQueryChange}
            placeholder={strings.tickets.searchPlaceholder}
          />
        </View>

        <View style={styles.filterItem}>
          <SegmentedToggle
            options={statusOptions}
            activeKey={selectedStatusId}
            onChange={onStatusChange}
            testIDPrefix="status-tab"
            styleOverrides={segmentStyles}
          />
        </View>

        <TicketCategoryTabs
          categories={SELECTABLE_TICKET_CATEGORIES}
          selectedId={selectedCategoryId}
          onSelect={onCategoryChange}
          isCompact={isCompact}
        />
      </View>
    </View>
  );
}
