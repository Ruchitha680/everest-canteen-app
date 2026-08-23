import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { palette } from '../../../../theme/colors';
import type { Ticket } from '../../types';
import { TicketCard } from './TicketCard';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't-1',
    title: 'Ceiling fan not working',
    location: 'Block A / Room 101',
    category: 'electrician',
    time: '2h ago',
    status: 'Open',
    ...overrides,
  };
}

async function renderCard(ticket: Ticket, role: 'chef' | 'user' = 'user') {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <TicketCard ticket={ticket} role={role} />
      </ThemeProvider>,
    );
  });
  return tree;
}

function findOne(tree: renderer.ReactTestRenderer, testID: string) {
  const all = tree.root.findAll((node) => node.props.testID === testID);
  if (all.length === 0) {
    throw new Error(`No node with testID ${testID}`);
  }
  return all[0]!;
}

function exists(tree: renderer.ReactTestRenderer, testID: string): boolean {
  return tree.root.findAll((node) => node.props.testID === testID).length > 0;
}

describe('TicketCard', () => {
  it('renders title, location, and relative time', async () => {
    const tree = await renderCard(makeTicket());
    const texts = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(texts).toContain('Ceiling fan not working');
    expect(texts).toContain('Block A / Room 101');
    expect(texts).toContain('2h ago');
  });

  it('shows the Open badge for open tickets', async () => {
    const tree = await renderCard(makeTicket({ status: 'Open' }));
    const badge = findOne(tree, 'ticket-status-t-1');
    expect(badge.findByType(Text).props.children).toBe(
      strings.tickets.statusOpen,
    );
    // Open uses the existing green family.
    expect(JSON.stringify(badge.props.style)).toContain(palette.greenDark);
  });

  it('shows the Resolved badge with muted styling for resolved tickets', async () => {
    const tree = await renderCard(
      makeTicket({ id: 't-2', status: 'Resolved' }),
    );
    const badge = findOne(tree, 'ticket-status-t-2');
    expect(badge.findByType(Text).props.children).toBe(
      strings.tickets.statusResolved,
    );
    // Resolved must NOT use the green family.
    expect(JSON.stringify(badge.props.style)).not.toContain(palette.greenDark);
  });

  it('offers no resolve action to users', async () => {
    const tree = await renderCard(makeTicket(), 'user');
    expect(exists(tree, 'resolve-t-1')).toBe(false);
  });

  it('card is addressable by its ticket id', async () => {
    const tree = await renderCard(makeTicket());
    expect(exists(tree, 'ticket-card-t-1')).toBe(true);
  });

  it('invokes onResolve when the chef presses the resolve pill', async () => {
    const onResolve = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard ticket={makeTicket()} role="chef" onResolve={onResolve} />
        </ThemeProvider>,
      );
    });
    const pill = findOne(tree, 'resolve-t-1');
    await act(async () => {
      pill.props.onPress();
    });
    expect(onResolve).toHaveBeenCalledWith('t-1');
  });

  it('hides the resolve pill for already-resolved tickets even for chefs', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard ticket={makeTicket({ status: 'Resolved' })} role="chef" />
        </ThemeProvider>,
      );
    });
    expect(exists(tree, 'resolve-t-1')).toBe(false);
  });
});
