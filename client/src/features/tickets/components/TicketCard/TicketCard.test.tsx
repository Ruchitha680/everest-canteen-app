import { act } from 'react';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { palette } from '../../../../theme/colors';
import { fontSizeScale } from '../../../../theme/typography';
import { BREAKPOINTS } from '../../../../utils/responsive';
import type { Ticket } from '../../types';
import { TicketCard } from './TicketCard';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 1280, height: 800 })),
}));

const mockDimensions = useWindowDimensions as jest.Mock;

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't-1',
    title: 'Ceiling fan not working',
    location: 'Block A / Room 101',
    category: 'electrician',
    description: '',
    time: '2h ago',
    createdAt: null,
    raisedByUid: 'user-1',
    raisedByRole: 'user',
    raisedByName: 'Alex Johnson',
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
    const label = badge.findByType(Text);
    expect(label.props.children).toBe(strings.tickets.statusOpen);
    expect(JSON.stringify(badge.props.style)).toContain(palette.redLight);
    expect(JSON.stringify(label.props.style)).toContain(palette.errorRed);
    expect(JSON.stringify(badge.props.style)).not.toContain(palette.greenDark);
  });

  it('marks open tickets with a red status dot', async () => {
    const tree = await renderCard(makeTicket({ status: 'Open' }));
    const dot = findOne(tree, 'ticket-dot-t-1');
    expect(JSON.stringify(dot.props.style)).toContain(palette.errorRed);
  });

  it('shows the Resolved badge with mint styling for resolved tickets', async () => {
    const tree = await renderCard(
      makeTicket({ id: 't-2', status: 'Resolved' }),
    );
    const badge = findOne(tree, 'ticket-status-t-2');
    expect(badge.findByType(Text).props.children).toBe(
      strings.tickets.statusResolved,
    );

    expect(JSON.stringify(badge.props.style)).toContain(palette.greenLight);
    expect(JSON.stringify(badge.findByType(Text).props.style)).toContain(
      palette.greenDark,
    );
  });

  it('marks resolved tickets with a green status dot', async () => {
    const tree = await renderCard(
      makeTicket({ id: 't-3', status: 'Resolved' }),
    );
    const dot = findOne(tree, 'ticket-dot-t-3');
    expect(JSON.stringify(dot.props.style)).toContain(palette.successGreen);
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

  it('keeps the status and both actions on one row at phone widths', async () => {
    try {
      for (const width of [
        BREAKPOINTS.phone - 1,
        BREAKPOINTS.narrowPhone - 1,
      ] as const) {
        mockDimensions.mockReturnValue({ width, height: 844 });
        let tree!: renderer.ReactTestRenderer;
        await act(async () => {
          tree = renderer.create(
            <ThemeProvider>
              <TicketCard
                ticket={makeTicket()}
                role="chef"
                onResolve={jest.fn()}
                onShowDetails={jest.fn()}
              />
            </ThemeProvider>,
          );
        });

        const resolve = findOne(tree, 'resolve-t-1');
        const details = findOne(tree, 'view-details-t-1');
        const rowStyle = StyleSheet.flatten(resolve.parent?.props.style);
        expect(rowStyle.flexWrap).toBe('nowrap');
        expect(rowStyle.width).toBe('100%');

        for (const pill of [resolve, details]) {
          const pillStyle = StyleSheet.flatten(pill.props.style);
          expect(pillStyle.flexBasis).toBeUndefined();
          expect(pillStyle.flexGrow).toBe(1);
        }

        const fontSize = StyleSheet.flatten(
          resolve.findByType(Text).props.style,
        ).fontSize;
        expect(fontSize).toBe(
          width < BREAKPOINTS.narrowPhone
            ? fontSizeScale[11]
            : fontSizeScale[12],
        );
      }
    } finally {
      mockDimensions.mockReturnValue({ width: 1280, height: 800 });
    }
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

  it('shows the edit pill only when onEdit is provided for an open ticket', async () => {
    const onEdit = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard ticket={makeTicket()} role="user" onEdit={onEdit} />
        </ThemeProvider>,
      );
    });
    await act(async () => {
      findOne(tree, 'edit-t-1').props.onPress();
    });
    expect(onEdit).toHaveBeenCalledWith('t-1');

    const withoutEdit = await renderCard(makeTicket(), 'user');
    expect(exists(withoutEdit, 'edit-t-1')).toBe(false);

    const resolvedWithEdit = await renderCard(
      makeTicket({ status: 'Resolved' }),
      'user',
    );
    expect(exists(resolvedWithEdit, 'edit-t-1')).toBe(false);
  });

  it('shows the delete action only for own tickets with onDelete provided', async () => {
    const onDelete = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard
            ticket={makeTicket()}
            role="user"
            sessionUid="user-1"
            onDelete={onDelete}
          />
        </ThemeProvider>,
      );
    });
    await act(async () => {
      findOne(tree, 'delete-t-1').props.onPress();
    });
    expect(onDelete).toHaveBeenCalledWith('t-1');

    const other = await act(async () =>
      renderer.create(
        <ThemeProvider>
          <TicketCard
            ticket={makeTicket()}
            role="user"
            sessionUid="someone-else"
            onDelete={onDelete}
          />
        </ThemeProvider>,
      ),
    );
    expect(exists(other, 'delete-t-1')).toBe(false);
  });

  it('hides delete for an own resolved ticket even with onDelete provided', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard
            ticket={makeTicket({ status: 'Resolved' })}
            role="user"
            sessionUid="user-1"
            onDelete={jest.fn()}
          />
        </ThemeProvider>,
      );
    });
    expect(exists(tree, 'delete-t-1')).toBe(false);
  });

  it('pressing View Details raises the details callback', async () => {
    const onShowDetails = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard
            ticket={makeTicket()}
            role="user"
            onShowDetails={onShowDetails}
          />
        </ThemeProvider>,
      );
    });
    const detailsBtn = findOne(tree, 'view-details-t-1');
    await act(async () => {
      detailsBtn.props.onPress();
    });
    expect(onShowDetails).toHaveBeenCalledWith('t-1');
  });

  it('pressing the title raises the details callback', async () => {
    const onShowDetails = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard
            ticket={makeTicket()}
            role="user"
            onShowDetails={onShowDetails}
          />
        </ThemeProvider>,
      );
    });
    const pressables = tree.root.findAll(
      (n) => typeof n.props.onPress === 'function',
    );
    expect(pressables.length).toBeGreaterThanOrEqual(2);
  });

  it('card is a View without its own press handler', async () => {
    const tree = await renderCard(makeTicket());
    const card = findOne(tree, 'ticket-card-t-1');
    expect(card.props.onPress).toBeUndefined();
  });

  it('shows "Raised by you" badge when sessionUid matches the ticket owner', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <TicketCard ticket={makeTicket()} role="user" sessionUid="user-1" />
        </ThemeProvider>,
      );
    });
    expect(exists(tree, 'raised-by-you-t-1')).toBe(true);
  });

  it('hides "Raised by you" badge when sessionUid does not match', async () => {
    const tree = await renderCard(makeTicket(), 'user');
    expect(exists(tree, 'raised-by-you-t-1')).toBe(false);
  });

  it('does not show "Raised by you" badge when sessionUid is not provided', async () => {
    const tree = await renderCard(makeTicket(), 'user');
    expect(exists(tree, 'raised-by-you-t-1')).toBe(false);
  });

  it('keeps the created time on the same line as the location on wide screens', async () => {
    mockDimensions.mockReturnValue({ width: 1280, height: 800 });
    const tree = await renderCard(makeTicket());
    const timeRow = findOne(tree, 'ticket-meta-time-t-1');
    expect(JSON.stringify(timeRow.props.style)).not.toContain(
      'flexBasis":"100%',
    );
  });

  it('moves the created time to its own line on phone widths', async () => {
    mockDimensions.mockReturnValue({ width: 390, height: 844 });
    const tree = await renderCard(makeTicket());
    const timeRow = findOne(tree, 'ticket-meta-time-t-1');
    expect(JSON.stringify(timeRow.props.style)).toContain('flexBasis":"100%');
  });
});
