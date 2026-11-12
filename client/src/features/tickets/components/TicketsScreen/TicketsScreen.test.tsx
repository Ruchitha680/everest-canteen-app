jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

import { act } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import renderer from 'react-test-renderer';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { ApiError } from '../../../../services/api/apiClient';
import { CartProvider } from '../../../cart/context/CartContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { getTheme } from '../../../../theme/theme';
import {
  TicketsDataProvider,
  useTicketsData,
} from '../../context/TicketsDataContext';
import { STATUS_TABS, TICKET_CATEGORIES, type Ticket } from '../../types';
import { TicketsScreen } from './TicketsScreen';
import {
  createTicketRequest,
  deleteTicketRequest,
  fetchTicketDetails,
  resolveTicketRequest,
  updateTicketRequest,
} from '../../services/ticketApi';
import { subscribeToTicketUpdates } from '../../services/ticketsRealtime';
import { remoteSyncEnabled } from '../../../menu/services/menuApi';

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useNavigation: jest.fn(),
  useLocalSearchParams: jest.fn(),
  router: {
    push: jest.fn(),
    replace: jest.fn(),
  },
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  getCart: jest.fn().mockResolvedValue(null),
  removeCartItemLocally: jest
    .fn()
    .mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../menu/services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(),
}));

jest.mock('../../services/ticketApi', () => ({
  createTicketRequest: jest.fn(),
  fetchTicketDetails: jest.fn(),
  resolveTicketRequest: jest.fn(),
  deleteTicketRequest: jest.fn(),
  updateTicketRequest: jest.fn(),
}));

jest.mock('../../services/ticketsRealtime', () => ({
  subscribeToTicketUpdates: jest.fn(),
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: jest.fn().mockReturnValue({
    user: null,
    uid: null,
    role: null,
    isLoading: false,
    isAuthenticated: false,
    sessionEndedReason: null,
    setRole: jest.fn(),
    getIdToken: jest.fn(() => Promise.resolve('test-token')),
    clearSession: jest.fn(),
    dismissSessionEndedNotice: jest.fn(),
    retryRestore: jest.fn(),
  }),
}));

jest.mock('../../../cart/services/cartStorage', () => ({
  subscribeToCartStorage: jest.fn(() => jest.fn()),
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
  loadCookingRequest: jest.fn().mockResolvedValue(''),
  saveCookingRequest: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../cart/hooks/useHasUnavailableInCart', () => ({
  useHasUnavailableInCart: () => false,
}));

jest.mock('../../../cart/context/CartWarningContext', () => ({
  CartWarningProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  useCartWarning: () => ({
    pendingRemovals: [],
    recordRemoval: jest.fn(),
    consumeRemovals: jest.fn(() => []),
  }),
}));

jest.mock('../../../toast/context/ToastContext', () => ({
  useToast: () => ({
    show: mockShowToast,
    dismiss: jest.fn(),
    isActive: () => false,
  }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockShowToast = jest.fn();

const mockPush = router.push as jest.Mock;
const mockUseLocalSearchParams = jest.requireMock('expo-router')
  .useLocalSearchParams as jest.Mock;
const mockUseNavigation = jest.requireMock('expo-router')
  .useNavigation as jest.Mock;
const mockRemoteSyncEnabled = jest.mocked(remoteSyncEnabled);
const mockFetchTicketDetails = jest.mocked(fetchTicketDetails);
const mockCreateTicket = jest.mocked(createTicketRequest);
const mockUpdateTicket = jest.mocked(updateTicketRequest);
const mockResolveTicket = jest.mocked(resolveTicketRequest);
const mockDeleteTicket = jest.mocked(deleteTicketRequest);
const mockSubscribe = jest.mocked(subscribeToTicketUpdates);

let pushTickets: (tickets: Ticket[]) => void;

let serverTickets: Ticket[] = [];

function upsertServerTicket(ticket: Ticket): void {
  serverTickets = serverTickets.some((entry) => entry.id === ticket.id)
    ? serverTickets.map((entry) => (entry.id === ticket.id ? ticket : entry))
    : [...serverTickets, ticket];
}

function makeSession(uid: string | null, role: 'chef' | 'user'): void {
  const authContext = jest.requireMock('../../../auth/context/SessionContext');
  const useSession = authContext.useSession as jest.Mock;

  useSession.mockReturnValue({
    role,
    uid,
    setRole: jest.fn(),
    clearRole: jest.fn(),
    getIdToken: jest.fn(() => Promise.resolve('test-token')),
  });
}

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'TKT-100001',
    title: 'Fan noisy',
    location: 'Block C / Room 9',
    category: 'electrician',
    description: 'Wobbling at high speed',
    time: 'Today · 10:00 AM',
    createdAt: '2026-08-25T10:00:00.000Z',
    raisedByUid: 'user-1',
    raisedByRole: 'user',
    raisedByName: 'Alex Johnson',
    status: 'Open',
    ...overrides,
  };
}

const USER_LIST = [
  makeTicket({ id: 'TKT-100001' }),
  makeTicket({ id: 'TKT-100005', status: 'Resolved' }),
  makeTicket({
    id: 'TKT-100002',
    title: 'Sink clogged',
    location: 'Pantry',
    category: 'plumber',
    description: 'Water overflow',
  }),
];

function screenTree(role: 'chef' | 'user', isCompact = false, enabled = true) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        insets: { top: 0, bottom: 0, left: 0, right: 0 },
        frame: { x: 0, y: 0, width: 0, height: 0 },
      }}
    >
      <ThemeProvider>
        <CartProvider>
          <TicketsDataProvider enabled={enabled}>
            <TicketsScreen role={role} isCompact={isCompact} />
          </TicketsDataProvider>
        </CartProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

async function renderScreen(role: 'chef' | 'user', isCompact = false) {
  let tree!: renderer.ReactTestRenderer;

  await act(async () => {
    tree = renderer.create(screenTree(role, isCompact));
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

function containsTestId(node: unknown, testID: string): boolean {
  if (node === null || typeof node !== 'object') {
    return false;
  }

  const element = node as { props?: Record<string, unknown> };

  if (element.props?.testID === testID) {
    return true;
  }

  const children = element.props?.children;

  const list = Array.isArray(children) ? children : [children];

  return list.some((child) => containsTestId(child, testID));
}

function texts(tree: renderer.ReactTestRenderer): unknown[] {
  return tree.root.findAllByType(Text).map((node) => node.props.children);
}

describe('TicketsScreen', () => {
  beforeEach(() => {
    mockShowToast.mockClear();
    mockPush.mockClear();
    mockUseLocalSearchParams.mockReturnValue({});
    mockFetchTicketDetails.mockClear();
    mockUseNavigation.mockReturnValue({
      addListener: jest.fn(() => jest.fn()),
    });

    mockRemoteSyncEnabled.mockReturnValue(true);

    makeSession('user-1', 'user');

    serverTickets = [...USER_LIST];
    mockFetchTicketDetails.mockResolvedValue(null);
    mockCreateTicket.mockResolvedValue(null);
    mockUpdateTicket.mockResolvedValue(null);
    mockResolveTicket.mockResolvedValue(null);
    mockDeleteTicket.mockResolvedValue(null);

    mockSubscribe.mockImplementation((onTickets) => {
      pushTickets = (tickets) => {
        serverTickets = [...tickets];
        onTickets(tickets);
      };
      onTickets(serverTickets);
      return () => {};
    });
  });

  it('keeps ticket filters visible while the initial ticket snapshot loads', async () => {
    mockSubscribe.mockImplementationOnce(() => () => {});
    const tree = await renderScreen('user');
    const list = tree.root.findByType(FlatList);

    expect(exists(tree, 'status-tab-open')).toBe(true);
    expect(exists(tree, 'category-filter-bar')).toBe(true);
    expect(list.props.data).toHaveLength(0);
    expect(
      containsTestId(list.props.ListEmptyComponent, 'tickets-loading'),
    ).toBe(true);
  });

  it('finishes loading after leaving during a pending load and returning', async () => {
    mockSubscribe.mockClear();
    mockSubscribe.mockImplementationOnce(() => () => {});
    const tree = await renderScreen('user');

    expect(mockSubscribe).toHaveBeenCalledTimes(1);
    expect(
      containsTestId(
        tree.root.findByType(FlatList).props.ListEmptyComponent,
        'tickets-loading',
      ),
    ).toBe(true);

    await act(async () => {
      tree.update(screenTree('user', false, false));
    });

    expect(exists(tree, 'tickets-loading')).toBe(false);

    mockSubscribe.mockImplementation((onTickets) => {
      pushTickets = onTickets;
      return () => {};
    });

    await act(async () => {
      tree.update(screenTree('user', false, true));
    });

    expect(mockSubscribe).toHaveBeenCalledTimes(2);
    expect(
      containsTestId(
        tree.root.findByType(FlatList).props.ListEmptyComponent,
        'tickets-loading',
      ),
    ).toBe(true);

    await act(async () => {
      pushTickets(USER_LIST);
    });

    expect(exists(tree, 'tickets-loading')).toBe(false);
    expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);
  });

  it('renders status tabs (Open selected by default) and category chips without All', async () => {
    const tree = await renderScreen('user');

    for (const status of STATUS_TABS) {
      expect(exists(tree, `status-tab-${status.id}`)).toBe(true);
    }

    for (const category of TICKET_CATEGORIES) {
      if (category.id === 'all') {
        expect(exists(tree, `category-pill-${category.id}`)).toBe(false);
      } else {
        expect(exists(tree, `category-pill-${category.id}`)).toBe(true);
      }
    }

    const open = findOne(tree, 'status-tab-open');

    expect(open.props.accessibilityState.selected).toBe(true);
    expect(StyleSheet.flatten(open.props.style).backgroundColor).toBe(
      getTheme('light').colors.accent,
    );
  });

  it('resets to the Open tab when the screen regains focus after navigating away', async () => {
    const listeners: Record<string, () => void> = {};
    mockUseNavigation.mockReturnValue({
      addListener: jest.fn((event: string, handler: () => void) => {
        listeners[event] = handler;
        return jest.fn();
      }),
    });

    const tree = await renderScreen('user');

    await act(async () => {
      findOne(tree, 'status-tab-resolved').props.onPress();
    });

    const resolved = findOne(tree, 'status-tab-resolved');
    expect(resolved.props.accessibilityState.selected).toBe(true);

    await act(async () => {
      listeners.focus?.();
    });

    const open = findOne(tree, 'status-tab-open');
    expect(open.props.accessibilityState.selected).toBe(true);

    const resolvedAfter = findOne(tree, 'status-tab-resolved');
    expect(resolvedAfter.props.accessibilityState.selected).toBe(false);
  });

  it('lists only electrician open tickets on the Open tab (default), then filters per category', async () => {
    const tree = await renderScreen('user');

    expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);
    expect(exists(tree, 'ticket-card-TKT-100002')).toBe(false);
    expect(exists(tree, 'ticket-card-TKT-100005')).toBe(false);

    await act(async () => {
      findOne(tree, 'category-pill-plumber').props.onPress();
    });

    expect(exists(tree, 'ticket-card-TKT-100002')).toBe(true);
    expect(exists(tree, 'ticket-card-TKT-100001')).toBe(false);
  });

  it('lists only resolved tickets on the Resolved tab', async () => {
    const tree = await renderScreen('user');

    await act(async () => {
      findOne(tree, 'status-tab-resolved').props.onPress();
    });

    expect(exists(tree, 'ticket-card-TKT-100005')).toBe(true);
    expect(exists(tree, 'ticket-card-TKT-100001')).toBe(false);
    expect(exists(tree, 'ticket-card-TKT-100002')).toBe(false);
  });

  it('shows the empty state for a category without tickets', async () => {
    const tree = await renderScreen('chef');

    await act(async () => {
      findOne(tree, 'category-pill-other').props.onPress();
    });

    expect(exists(tree, 'empty-category-state')).toBe(true);
  });

  it('shows the floating report button for both roles', async () => {
    const userTree = await renderScreen('user');

    expect(exists(userTree, 'fab-report-ticket')).toBe(true);

    makeSession('chef-1', 'chef');

    const chefTree = await renderScreen('chef');

    expect(exists(chefTree, 'fab-report-ticket')).toBe(true);
  });

  it('opens the report dialog from the fab and creates a ticket on submit', async () => {
    const created = makeTicket({
      id: 'TKT-900009',
      title: 'Leaky tap',
      location: 'Kitchen sink',
      category: 'plumber',
      description: '',
    });

    mockCreateTicket.mockResolvedValue(created);

    const tree = await renderScreen('user');

    await act(async () => {
      findOne(tree, 'fab-report-ticket').props.onPress();
    });

    expect(exists(tree, 'report-modal')).toBe(true);

    await act(async () => {
      findOne(tree, 'report-submit').props.onPress();
    });

    expect(exists(tree, 'report-error-title')).toBe(true);
    expect(mockCreateTicket).not.toHaveBeenCalled();

    await act(async () => {
      findOne(tree, 'report-title').props.onChangeText('Leaky tap');
    });

    await act(async () => {
      findOne(tree, 'report-location').props.onChangeText('Kitchen sink');
    });

    await act(async () => {
      findOne(tree, 'report-description').props.onChangeText('Under the sink');
    });

    await act(async () => {
      findOne(tree, 'report-category-option-plumber').props.onPress();
    });

    await act(async () => {
      findOne(tree, 'report-submit').props.onPress();
    });

    expect(exists(tree, 'report-modal')).toBe(false);

    expect(mockCreateTicket).toHaveBeenCalledWith({
      title: 'Leaky tap',
      location: 'Kitchen sink',
      category: 'plumber',
      description: 'Under the sink',
    });

    upsertServerTicket(created);

    await act(async () => {
      findOne(tree, 'category-pill-plumber').props.onPress();
    });

    const cardTexts = texts(tree).map(String).join('|');

    expect(cardTexts).toContain('Leaky tap');
  });

  it('keeps a created ticket hidden while the report form is open, revealing it only after submit closes the form', async () => {
    const created = makeTicket({
      id: 'TKT-900009',
      title: 'Leaky tap',
      location: 'Kitchen sink',
      category: 'electrician',
      description: '',
    });

    mockCreateTicket.mockResolvedValue(created);

    const tree = await renderScreen('user');

    await act(async () => {
      findOne(tree, 'fab-report-ticket').props.onPress();
    });

    await act(async () => {
      findOne(tree, 'report-title').props.onChangeText('Leaky tap');
    });

    await act(async () => {
      findOne(tree, 'report-location').props.onChangeText('Kitchen sink');
    });

    await act(async () => {
      findOne(tree, 'report-description').props.onChangeText('Under the sink');
    });

    await act(async () => {
      pushTickets([...USER_LIST, created]);
    });

    expect(exists(tree, 'report-modal')).toBe(true);
    expect(texts(tree).map(String).join('|')).not.toContain('Leaky tap');

    await act(async () => {
      findOne(tree, 'report-submit').props.onPress();
    });

    expect(exists(tree, 'report-modal')).toBe(false);

    const cardTexts = texts(tree).map(String).join('|');

    expect(cardTexts).toContain('Leaky tap');
  });

  it('keeps the sheet open with an error when creation fails', async () => {
    mockCreateTicket.mockRejectedValue(new ApiError(0, 'NETWORK', 'down'));

    const tree = await renderScreen('user');

    await act(async () => {
      findOne(tree, 'fab-report-ticket').props.onPress();
    });

    await act(async () => {
      findOne(tree, 'report-title').props.onChangeText('Leaky tap');
    });

    await act(async () => {
      findOne(tree, 'report-location').props.onChangeText('Kitchen sink');
    });

    await act(async () => {
      findOne(tree, 'report-description').props.onChangeText('Dripping');
    });

    await act(async () => {
      findOne(tree, 'report-submit').props.onPress();
    });

    expect(exists(tree, 'report-modal')).toBe(true);

    const error = findOne(tree, 'report-error-submit');

    expect(error.findByType(Text).props.children).toBe(
      strings.tickets.reportFailed,
    );
  });

  it('cancel leaves the list unchanged', async () => {
    const tree = await renderScreen('user');

    await act(async () => {
      findOne(tree, 'fab-report-ticket').props.onPress();
    });

    await act(async () => {
      findOne(tree, 'report-title').props.onChangeText('Ghost ticket');
    });

    await act(async () => {
      findOne(tree, 'report-cancel').props.onPress();
    });

    expect(exists(tree, 'report-modal')).toBe(false);

    for (const category of TICKET_CATEGORIES.filter((c) => c.id !== 'all')) {
      await act(async () => {
        findOne(tree, `category-pill-${category.id}`).props.onPress();
      });

      expect(JSON.stringify(texts(tree))).not.toContain('Ghost ticket');
    }
  });

  describe('edit ticket (spec 010 US1)', () => {
    it('offers Edit only on the viewer’s own open tickets', async () => {
      makeSession('user-1', 'user');

      const tree = await renderScreen('user');

      expect(exists(tree, 'edit-TKT-100001')).toBe(true);

      await act(async () => {
        findOne(tree, 'category-pill-electrician').props.onPress();
      });

      expect(exists(tree, 'edit-TKT-100001')).toBe(true);

      expect(exists(tree, 'edit-TKT-100005')).toBe(false);
    });

    it('prefills the form, saves through the API, and updates the card', async () => {
      const edited = makeTicket({
        title: 'Rewired fan',
        category: 'plumber',
      });

      mockUpdateTicket.mockResolvedValue(edited);

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'edit-TKT-100001').props.onPress();
      });

      expect(findOne(tree, 'report-title').props.value).toBe('Fan noisy');

      expect(findOne(tree, 'report-location').props.value).toBe(
        'Block C / Room 9',
      );

      await act(async () => {
        findOne(tree, 'report-title').props.onChangeText('Rewired fan');
      });

      await act(async () => {
        findOne(tree, 'report-description').props.onChangeText(
          'Wobbling fixed',
        );
      });

      await act(async () => {
        findOne(tree, 'report-category-option-plumber').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'report-submit').props.onPress();
      });

      expect(exists(tree, 'report-modal')).toBe(false);

      expect(mockUpdateTicket).toHaveBeenCalledWith('TKT-100001', {
        title: 'Rewired fan',
        location: 'Block C / Room 9',
        category: 'plumber',
        description: 'Wobbling fixed',
      });

      upsertServerTicket(edited);

      await act(async () => {
        findOne(tree, 'category-pill-plumber').props.onPress();
      });

      const cardTexts = texts(tree).map(String).join('|');

      expect(cardTexts).toContain('Rewired fan');
    });

    it('shows an inline failure and keeps original values intact', async () => {
      mockUpdateTicket.mockRejectedValue(new ApiError(409, 'CONFLICT', 'x'));

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'edit-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'report-title').props.onChangeText('Changed');
      });

      await act(async () => {
        findOne(tree, 'report-description').props.onChangeText('Updated');
      });

      await act(async () => {
        findOne(tree, 'report-submit').props.onPress();
      });

      expect(exists(tree, 'report-modal')).toBe(true);

      expect(findOne(tree, 'report-error-submit')).toBeDefined();

      await act(async () => {
        findOne(tree, 'report-cancel').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'edit-TKT-100001').props.onPress();
      });

      expect(findOne(tree, 'report-title').props.value).toBe('Fan noisy');
    });

    it('keeps the edited card unchanged while the edit form is open, even if a snapshot arrives', async () => {
      const edited = makeTicket({
        title: 'Rewired fan',
        category: 'plumber',
      });

      mockUpdateTicket.mockResolvedValue(edited);

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'edit-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'report-title').props.onChangeText('Rewired fan');
      });

      await act(async () => {
        pushTickets([
          ...USER_LIST.filter((t) => t.id !== 'TKT-100001'),
          edited,
        ]);
      });

      expect(exists(tree, 'report-modal')).toBe(true);
      expect(texts(tree).map(String).join('|')).not.toContain('Rewired fan');

      await act(async () => {
        findOne(tree, 'report-submit').props.onPress();
      });

      expect(exists(tree, 'report-modal')).toBe(false);

      await act(async () => {
        findOne(tree, 'category-pill-plumber').props.onPress();
      });

      const cardTexts = texts(tree).map(String).join('|');

      expect(cardTexts).toContain('Rewired fan');
    });
  });

  describe('view details (spec 010 US2)', () => {
    it('loads fresh details when a card is pressed', async () => {
      mockFetchTicketDetails.mockResolvedValue(makeTicket());

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'view-details-TKT-100001').props.onPress();
      });

      expect(mockFetchTicketDetails).toHaveBeenCalledWith('TKT-100001');

      expect(exists(tree, 'ticket-details-content')).toBe(true);

      const detail = texts(tree).map(String).join('|');

      expect(detail).toContain('Wobbling at high speed');

      expect(exists(tree, 'ticket-raised-by-TKT-100001')).toBe(true);
    });

    it('shows raised-by with (you) suffix for own ticket', async () => {
      makeSession('user-1', 'user');

      mockFetchTicketDetails.mockResolvedValue(makeTicket());

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'view-details-TKT-100001').props.onPress();
      });

      await act(async () => {});

      const raisedByTexts = findOne(
        tree,
        'ticket-raised-by-TKT-100001',
      ).findAllByType(Text);

      const lastText = String(
        raisedByTexts[raisedByTexts.length - 1]?.props.children,
      );

      expect(lastText).toContain('Alex Johnson');

      expect(lastText).toContain(strings.tickets.raisedByYou ?? 'you');
    });

    it('shows the raised-by row to chefs', async () => {
      makeSession('chef-1', 'chef');

      mockFetchTicketDetails.mockResolvedValue(makeTicket());

      const tree = await renderScreen('chef');

      await act(async () => {
        findOne(tree, 'view-details-TKT-100001').props.onPress();
      });

      await act(async () => {});

      const raisedByTexts = findOne(
        tree,
        'ticket-raised-by-TKT-100001',
      ).findAllByType(Text);

      expect(raisedByTexts[raisedByTexts.length - 1]?.props.children).toBe(
        'Alex Johnson',
      );
    });

    it.each([
      [
        'not-found',
        new ApiError(404, 'NOT_FOUND', 'Ticket not found'),
        strings.tickets.detailsNotFound,
      ],
      [
        'unauthorized',
        new ApiError(403, 'FORBIDDEN', 'denied'),
        strings.tickets.detailsUnauthorized,
      ],
      [
        'load-failure',
        new ApiError(0, 'NETWORK', 'down'),
        strings.tickets.detailsLoadFailed,
      ],
    ])(
      'maps %s onto a clear message without leaking data',
      async (_name, rejection, expectedMessage) => {
        mockFetchTicketDetails.mockRejectedValue(rejection);

        const tree = await renderScreen('user');

        await act(async () => {
          findOne(tree, 'view-details-TKT-100001').props.onPress();
        });

        await act(async () => {});

        const error = findOne(tree, 'ticket-details-error');

        expect(error.findByType(Text).props.children).toBe(expectedMessage);

        expect(exists(tree, 'ticket-details-content')).toBe(false);
      },
    );

    it('closes without leaving state behind', async () => {
      mockFetchTicketDetails.mockResolvedValue(makeTicket());

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'view-details-TKT-100001').props.onPress();
      });

      await act(async () => {});

      await act(async () => {
        findOne(tree, 'ticket-details-close').props.onPress();
      });

      expect(exists(tree, 'ticket-details-modal')).toBe(false);
    });
  });

  describe('resolve ticket (spec 010 US3)', () => {
    it('asks for confirmation before flipping Open → Resolved', async () => {
      makeSession('chef-1', 'chef');

      const resolved = makeTicket({
        id: 'TKT-100001',
        status: 'Resolved',
      });

      mockResolveTicket.mockResolvedValue(resolved);

      const tree = await renderScreen('chef');

      await act(async () => {
        findOne(tree, 'resolve-TKT-100001').props.onPress();
      });

      expect(exists(tree, 'confirm-dialog')).toBe(true);

      expect(mockResolveTicket).not.toHaveBeenCalled();

      await act(async () => {
        findOne(tree, 'confirm-delete-cancel').props.onPress();
      });

      expect(exists(tree, 'confirm-dialog')).toBe(false);

      expect(
        findOne(tree, 'ticket-status-TKT-100001').findByType(Text).props
          .children,
      ).toBe(strings.tickets.statusOpen);

      await act(async () => {
        findOne(tree, 'resolve-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'confirm-delete-accept').props.onPress();
      });

      expect(mockResolveTicket).toHaveBeenCalledWith('TKT-100001');

      upsertServerTicket(resolved);

      await act(async () => {
        findOne(tree, 'status-tab-resolved').props.onPress();
      });

      expect(
        findOne(tree, 'ticket-status-TKT-100001').findByType(Text).props
          .children,
      ).toBe(strings.tickets.statusResolved);

      expect(exists(tree, 'resolve-TKT-100001')).toBe(false);

      expect(exists(tree, 'confirm-dialog')).toBe(false);
    });

    it('leaves the ticket Open and surfaces an error when resolve fails', async () => {
      makeSession('chef-1', 'chef');

      mockResolveTicket.mockRejectedValue(new ApiError(0, 'NETWORK', 'down'));

      const tree = await renderScreen('chef');

      await act(async () => {
        findOne(tree, 'resolve-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'confirm-delete-accept').props.onPress();
      });

      expect(
        findOne(tree, 'ticket-status-TKT-100001').findByType(Text).props
          .children,
      ).toBe(strings.tickets.statusOpen);

      const banner = findOne(tree, 'tickets-action-error');

      expect(banner.findByType(Text).props.children).toBe(
        strings.tickets.actionFailed,
      );
    });

    it('never offers resolve actions to users', async () => {
      const tree = await renderScreen('user');

      expect(exists(tree, 'resolve-TKT-100001')).toBe(false);

      expect(exists(tree, 'resolve-TKT-100002')).toBe(false);
    });
  });

  describe('delete own ticket', () => {
    it('offers delete only on tickets the caller created', async () => {
      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'category-pill-plumber').props.onPress();
      });

      expect(exists(tree, 'delete-TKT-100002')).toBe(true);

      await act(async () => {
        findOne(tree, 'category-pill-electrician').props.onPress();
      });

      expect(exists(tree, 'delete-TKT-100001')).toBe(true);

      await act(async () => {
        findOne(tree, 'status-tab-resolved').props.onPress();
      });

      expect(exists(tree, 'delete-TKT-100005')).toBe(false);
    });

    it('does not offer delete on tickets created by another user', async () => {
      makeSession('user-2', 'user');

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'category-pill-plumber').props.onPress();
      });

      expect(exists(tree, 'delete-TKT-100002')).toBe(false);

      await act(async () => {
        findOne(tree, 'category-pill-electrician').props.onPress();
      });

      expect(exists(tree, 'delete-TKT-100001')).toBe(false);

      await act(async () => {
        findOne(tree, 'status-tab-resolved').props.onPress();
      });

      expect(exists(tree, 'delete-TKT-100005')).toBe(false);
    });

    it('asks for confirmation before deleting', async () => {
      makeSession('user-1', 'user');

      mockDeleteTicket.mockResolvedValue({ deleted: true });

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'delete-TKT-100001').props.onPress();
      });

      expect(exists(tree, 'confirm-dialog')).toBe(true);

      expect(mockDeleteTicket).not.toHaveBeenCalled();

      await act(async () => {
        findOne(tree, 'confirm-delete-cancel').props.onPress();
      });

      expect(exists(tree, 'confirm-dialog')).toBe(false);

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);
    });

    it('removes the ticket after confirmation and shows a toast', async () => {
      makeSession('user-1', 'user');

      mockDeleteTicket.mockResolvedValue({ deleted: true });

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'delete-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'confirm-delete-accept').props.onPress();
      });

      expect(mockDeleteTicket).toHaveBeenCalledWith('TKT-100001');

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(false);

      expect(exists(tree, 'confirm-dialog')).toBe(false);

      expect(mockShowToast).toHaveBeenCalledWith(
        strings.tickets.deleteSuccess.replace('{title}', 'Fan noisy'),
        {
          header: strings.tickets.deleteSuccessHeader,
          type: 'info',
          icon: 'delete',
        },
      );
    });

    it('keeps the ticket and surfaces an error when delete fails', async () => {
      makeSession('user-1', 'user');

      mockDeleteTicket.mockRejectedValue(new ApiError(0, 'NETWORK', 'down'));

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'delete-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'confirm-delete-accept').props.onPress();
      });

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);

      expect(exists(tree, 'confirm-dialog')).toBe(false);

      const banner = findOne(tree, 'tickets-action-error');

      expect(banner.findByType(Text).props.children).toBe(
        strings.tickets.actionFailed,
      );
    });

    it('keeps the error banner out of the sticky filter bar', async () => {
      makeSession('user-1', 'user');

      mockDeleteTicket.mockRejectedValue(new ApiError(0, 'NETWORK', 'down'));

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'delete-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'confirm-delete-accept').props.onPress();
      });

      const list = tree.root.findByType(FlatList);

      expect(
        containsTestId(list.props.ListHeaderComponent, 'tickets-action-error'),
      ).toBe(false);

      const errorRow = list.props.data.find(
        (row: { kind: string }) => row.kind === 'error',
      );

      expect(errorRow).toBeDefined();
      expect(errorRow.rowKey).toBe('tickets-action-error-row');

      expect(list.props.data[0]).toBe(errorRow);

      expect(list.props.keyExtractor(errorRow)).toBe(
        'tickets-action-error-row',
      );
    });

    it('renders the error banner above the empty state when no tickets match', async () => {
      makeSession('user-1', 'user');

      mockDeleteTicket.mockRejectedValue(new ApiError(0, 'NETWORK', 'down'));

      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'delete-TKT-100001').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'confirm-delete-accept').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('zzzznomatch');
      });

      expect(exists(tree, 'search-empty-state')).toBe(true);
      expect(exists(tree, 'tickets-action-error')).toBe(true);
    });
  });

  describe('search tickets', () => {
    it('renders a search bar above the filter tabs', async () => {
      const tree = await renderScreen('user');

      expect(exists(tree, 'menu-search')).toBe(true);
    });

    it('filters electrician tickets by title (default category)', async () => {
      const tree = await renderScreen('user');

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);

      expect(exists(tree, 'ticket-card-TKT-100002')).toBe(false);

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('Fan');
      });

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);

      expect(exists(tree, 'ticket-card-TKT-100002')).toBe(false);
    });

    it('filters by location', async () => {
      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'category-pill-plumber').props.onPress();
      });

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('Pantry');
      });

      expect(exists(tree, 'ticket-card-TKT-100002')).toBe(true);

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(false);
    });

    it('only matches visible fields, not the hidden description', async () => {
      const tree = await renderScreen('user');

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('Wobbling');
      });

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(false);

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('Fan');
      });

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);
    });

    it('shows search-no-results when nothing matches', async () => {
      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('zzz');
      });

      expect(exists(tree, 'search-empty-state')).toBe(true);

      expect(exists(tree, 'empty-category-state')).toBe(false);
    });

    it('resets search when switching category tabs', async () => {
      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('Fan');
      });

      expect(exists(tree, 'ticket-card-TKT-100002')).toBe(false);

      await act(async () => {
        findOne(tree, 'category-pill-plumber').props.onPress();
      });

      expect(exists(tree, 'ticket-card-TKT-100002')).toBe(true);
    });

    it('searches within a specific category tab', async () => {
      makeSession('chef-1', 'chef');

      const chefTickets = [
        makeTicket({
          id: 'TKT-100001',
          category: 'electrician',
        }),
        makeTicket({
          id: 'TKT-100002',
          title: 'Fan replacement',
          category: 'electrician',
        }),
        makeTicket({
          id: 'TKT-100003',
          title: 'Sink leak',
          category: 'plumber',
        }),
      ];

      serverTickets = chefTickets;

      const tree = await renderScreen('chef');

      await act(async () => {
        findOne(tree, 'category-pill-electrician').props.onPress();
      });

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);

      expect(exists(tree, 'ticket-card-TKT-100002')).toBe(true);

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('replacement');
      });

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(false);

      expect(exists(tree, 'ticket-card-TKT-100002')).toBe(true);
    });

    it('is case-insensitive', async () => {
      const tree = await renderScreen('user');

      await act(async () => {
        findOne(tree, 'menu-search-input').props.onChangeText('FAN');
      });

      expect(exists(tree, 'ticket-card-TKT-100001')).toBe(true);
    });
  });

  it('keeps both roles reading the same collection (shared state)', async () => {
    let tree!: renderer.ReactTestRenderer;
    let reporter!: ReturnType<typeof useTicketsData>;

    function Reporter() {
      reporter = useTicketsData();
      return null;
    }

    makeSession('chef-1', 'chef');

    const shared = makeTicket({
      id: 'TKT-800008',
      category: 'other',
      title: 'New crack',
      raisedByUid: 'user-1',
    });

    mockCreateTicket.mockResolvedValue(shared);

    await act(async () => {
      tree = renderer.create(
        <SafeAreaProvider
          initialMetrics={{
            insets: {
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
            },
            frame: {
              x: 0,
              y: 0,
              width: 0,
              height: 0,
            },
          }}
        >
          <ThemeProvider>
            <CartProvider>
              <TicketsDataProvider>
                <Reporter />
                <TicketsScreen role="chef" isCompact={false} />
              </TicketsDataProvider>
            </CartProvider>
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    await act(async () => {
      await reporter.reportTicket({
        title: 'New crack',
        location: 'Wall',
        category: 'other',
      });
    });

    upsertServerTicket(shared);

    await act(async () => {
      pushTickets(serverTickets);
    });

    const cards = new Set(
      tree.root
        .findAll((node) =>
          String(node.props.testID ?? '').startsWith('ticket-card-'),
        )
        .map((node) => node.props.testID),
    );

    expect(cards.size).toBe(1);
  });

  describe('push deep-link (spec 012)', () => {
    function deepLinkedTicket(id: string): Ticket {
      return makeTicket({
        id,
        title: 'Broken shower',
        location: 'Block A / Washroom',
        category: 'plumber',
        raisedByUid: 'user-9',
        raisedByRole: 'user',
        status: 'Open',
      });
    }

    it('opens the details modal when launched with a ticketId query param', async () => {
      makeSession('chef-1', 'chef');
      mockUseLocalSearchParams.mockReturnValue({ ticketId: 'TKT-880010' });
      mockFetchTicketDetails.mockResolvedValue(deepLinkedTicket('TKT-880010'));

      const tree = await renderScreen('chef');

      expect(exists(tree, 'ticket-details-content')).toBe(true);
      expect(mockFetchTicketDetails).toHaveBeenCalledWith('TKT-880010');

      const detail = texts(tree).map(String).join('|');
      expect(detail).toContain('Broken shower');
      expect(detail).toContain('Block A / Washroom');
    });

    it('leaves the details modal closed when no ticketId is given', async () => {
      mockUseLocalSearchParams.mockReturnValue({});

      const tree = await renderScreen('user');

      expect(exists(tree, 'ticket-details-content')).toBe(false);
      expect(mockFetchTicketDetails).not.toHaveBeenCalled();
    });

    it('selects the Resolved tab when launched with tab=resolved', async () => {
      makeSession('chef-1', 'chef');
      mockUseLocalSearchParams.mockReturnValue({
        ticketId: 'TKT-100005',
        tab: 'resolved',
      });
      mockFetchTicketDetails.mockResolvedValue(deepLinkedTicket('TKT-100005'));

      const tree = await renderScreen('chef');

      const resolved = findOne(tree, 'status-tab-resolved');
      expect(resolved.props.accessibilityState.selected).toBe(true);

      const open = findOne(tree, 'status-tab-open');
      expect(open.props.accessibilityState.selected).toBe(false);
    });
  });
});
