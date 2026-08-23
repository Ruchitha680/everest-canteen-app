import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import { TicketsDataProvider, useTicketsData } from './TicketsDataContext';
import type { Ticket, TicketDraft } from '../types';

const DRAFT: TicketDraft = {
  title: '  Fan noisy  ',
  location: ' Block C / Room 9 ',
  category: 'electrician',
};

let snapshot: {
  tickets: Ticket[];
  reportTicket: (draft: TicketDraft) => void;
  resolveTicket: (id: string) => void;
} | null = null;

function ctx() {
  if (!snapshot) {
    throw new Error('provider not rendered');
  }
  return snapshot;
}

function Reader() {
  snapshot = useTicketsData();
  return null;
}

async function renderTree(children: React.ReactNode) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <TicketsDataProvider>{children}</TicketsDataProvider>,
    );
  });
  return tree;
}

describe('TicketsDataContext', () => {
  beforeEach(() => {
    snapshot = null;
  });

  it('seeds the shared collection from INITIAL_TICKETS', async () => {
    await renderTree(<Reader />);
    const tickets = ctx().tickets;
    expect(tickets).toHaveLength(4);
    expect(tickets[0]?.id).toBe('seed-1');
  });

  it('reportTicket prepends a trimmed Open ticket labelled Just now', async () => {
    await renderTree(<Reader />);

    await act(async () => {
      ctx().reportTicket(DRAFT);
    });

    const tickets = ctx().tickets;
    expect(tickets).toHaveLength(5);
    expect(tickets[0]?.title).toBe('Fan noisy');
    expect(tickets[0]?.location).toBe('Block C / Room 9');
    expect(tickets[0]?.status).toBe('Open');
    expect(tickets[0]?.time).toBe('Just now');
    expect(tickets[0]?.category).toBe('electrician');
    // Prepend: seed order preserved below the new ticket.
    expect(tickets[1]?.id).toBe('seed-1');
  });

  it('resolveTicket flips only the matching ticket', async () => {
    await renderTree(<Reader />);

    await act(async () => {
      ctx().resolveTicket('seed-2');
    });

    const tickets = ctx().tickets;
    expect(tickets.find((t) => t.id === 'seed-2')?.status).toBe('Resolved');
    expect(tickets.find((t) => t.id === 'seed-2')?.time).toBe(
      'Yesterday, 9:00 AM',
    );
    expect(tickets.filter((t) => t.status === 'Resolved')).toHaveLength(1);
  });

  it('exposes the collection through consumers (probe integration)', async () => {
    function Probe() {
      const { tickets } = useTicketsData();
      return <Text testID="probe">{`${tickets.length}`}</Text>;
    }
    const tree = await renderTree(
      <>
        <Reader />
        <Probe />
      </>,
    );
    expect(tree.root.findByProps({ testID: 'probe' }).props.children).toBe('4');

    await act(async () => {
      ctx().reportTicket(DRAFT);
      ctx().resolveTicket('seed-2');
    });
    expect(tree.root.findByProps({ testID: 'probe' }).props.children).toBe('5');
  });

  it('throws when used outside the provider', async () => {
    let message = '';
    function Outside() {
      try {
        useTicketsData();
      } catch (error) {
        message = error instanceof Error ? error.message : '';
      }
      return null;
    }
    await act(async () => {
      renderer.create(<Outside />);
    });
    expect(message).toMatch(
      /useTicketsData must be used within a TicketsDataProvider/,
    );
  });
});
