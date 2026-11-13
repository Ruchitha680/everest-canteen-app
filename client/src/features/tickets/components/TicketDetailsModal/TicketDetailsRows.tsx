import { AppText as Text } from '../../../../components/AppText/AppText';
import { Fragment } from 'react';
import { ScrollView, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { formatOrderTimestamp } from '../../../orders/components/OrderCard/formatOrderTimestamp';
import { TICKET_CATEGORIES, type Ticket } from '../../types';
import type { TicketDetailsStyles } from './TicketDetailsModal.styles';

interface DetailRowProps {
  label: string;
  value: string;
  styles: TicketDetailsStyles;
  icon?: string;
  testID?: string;
  description?: boolean;
}

function DetailRow({
  label,
  value,
  styles,
  icon,
  testID,
  description,
}: DetailRowProps) {
  if (description) {
    return (
      <View style={styles.descriptionBlock}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.descriptionValue} testID={testID}>
          {value}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.row}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} testID={testID}>
        {icon ? `${icon} ${value}` : value}
      </Text>
    </View>
  );
}

interface TicketDetailsRowsProps {
  ticket: Ticket;
  styles: TicketDetailsStyles;
  sessionUid?: string;
}

interface TicketDetailRow {
  label: string;
  value: string;
  icon?: string;
  testID?: string;
  description?: boolean;
}

export function TicketDetailsRows({
  ticket,
  styles,
  sessionUid,
}: TicketDetailsRowsProps) {
  const category = TICKET_CATEGORIES.find(
    (entry) => entry.id === ticket.category,
  );

  const raisedByValue =
    sessionUid &&
    ticket.raisedByUid === sessionUid &&
    ticket.raisedByUid.length > 0
      ? `${ticket.raisedByName} (${strings.tickets.raisedByYou ?? 'you'})`
      : ticket.raisedByName;

  const rows: TicketDetailRow[] = [
    { label: strings.tickets.titleLabel, value: ticket.title },
    { label: strings.tickets.locationLabel, value: ticket.location },
    {
      label: strings.tickets.categoryLabel,
      value: category?.label ?? ticket.category,
      icon: category?.emoji,
    },
    {
      label: strings.tickets.raisedByLabel,
      value: raisedByValue,
      testID: `ticket-raised-by-${ticket.id}`,
    },
    {
      label: strings.tickets.createdLabel,
      value: ticket.createdAt
        ? formatOrderTimestamp(ticket.createdAt)
        : ticket.time,
    },
  ];

  if (ticket.description.length > 0) {
    rows.push({
      label: strings.tickets.descriptionLabel,
      value: ticket.description,
      description: true,
    });
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.rows}
      showsVerticalScrollIndicator={false}
    >
      {rows.map((row, index) => (
        <Fragment key={row.label}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <DetailRow
            label={row.label}
            value={row.value}
            styles={styles}
            icon={row.icon}
            testID={row.testID}
            description={row.description}
          />
        </Fragment>
      ))}
    </ScrollView>
  );
}
