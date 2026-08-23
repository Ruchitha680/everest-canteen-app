import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';

import strings from '../../../../constants/strings.json';
import {
  useActiveColorScheme,
  useTheme,
} from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import { TICKET_CATEGORIES, type TicketCategoryId } from '../../types';
import { useTicketsData } from '../../context/TicketsDataContext';
import { ticketsForCategory } from '../../services/ticketService';
import { TicketsHeader } from '../TicketsHeader/TicketsHeader';
import { TicketCategoryTabs } from '../TicketCategoryTabs/TicketCategoryTabs';
import { BottomTabBar } from '../../../menu/components/BottomTabBar/BottomTabBar';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { TicketCard } from '../TicketCard/TicketCard';
import { ReportIssueModal } from '../ReportIssueModal/ReportIssueModal';
import { createStyles } from './TicketsScreen.styles';

interface TicketsScreenProps {
  role: Role;
  isCompact: boolean;
}

/**
 * Tickets shell for both roles (spec 007): shared header/nav/tabs, one
 * collection filtered by category. Users get the report "+" fab; chefs
 * resolve on the cards themselves.
 */
export function TicketsScreen({ role, isCompact }: TicketsScreenProps) {
  const theme = useTheme();
  const styles = createStyles(theme, { compact: isCompact });
  const colorScheme = useActiveColorScheme();
  const { tickets, reportTicket, resolveTicket } = useTicketsData();
  const isChef = role === 'chef';

  const [selectedCategoryId, setSelectedCategoryId] =
    useState<TicketCategoryId>('electrician');
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);

  const visibleTickets = useMemo(
    () => ticketsForCategory(tickets, selectedCategoryId),
    [tickets, selectedCategoryId],
  );
  const selectedCategory =
    TICKET_CATEGORIES.find((category) => category.id === selectedCategoryId) ??
    TICKET_CATEGORIES[0];

  function handleTabSelect(tab: 'menu' | 'orders' | 'tickets'): void {
    if (tab === 'tickets') {
      return;
    }
    router.push(`/${tab}`);
  }

  return (
    <View style={styles.screen}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <TicketsHeader
        role={role}
        isCompact={isCompact}
        activeTab="tickets"
        onSelectTab={handleTabSelect}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <TicketCategoryTabs
          categories={TICKET_CATEGORIES}
          selectedId={selectedCategoryId}
          onSelect={(id) => setSelectedCategoryId(id as TicketCategoryId)}
          isCompact={isCompact}
        />
        <View style={styles.sectionHeading} testID="category-heading">
          <Text style={styles.sectionEmoji}>{selectedCategory?.emoji}</Text>
          <Text style={styles.sectionTitle}>{selectedCategory?.label}</Text>
        </View>
        {visibleTickets.length === 0 ? (
          <CenteredState
            emoji={selectedCategory?.emoji ?? strings.menu.emptyCategoryEmoji}
            message={strings.tickets.emptyMessage}
            testID="empty-category-state"
          />
        ) : (
          <View style={styles.cardList}>
            {visibleTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                role={role}
                onResolve={isChef ? resolveTicket : undefined}
              />
            ))}
          </View>
        )}
      </ScrollView>
      {!isChef ? (
        <Pressable
          testID="fab-report-ticket"
          accessibilityRole="button"
          accessibilityLabel={strings.tickets.reportTitle}
          style={styles.fab}
          onPress={() => {
            setIsReportModalVisible(true);
          }}
        >
          <Text style={styles.fabIcon}>+</Text>
        </Pressable>
      ) : null}
      {isCompact ? (
        <BottomTabBar activeTab="tickets" onSelect={handleTabSelect} />
      ) : null}
      <ReportIssueModal
        visible={isReportModalVisible}
        onClose={() => {
          setIsReportModalVisible(false);
        }}
        onSubmit={(draft) => {
          reportTicket(draft);
          setIsReportModalVisible(false);
        }}
      />
    </View>
  );
}
