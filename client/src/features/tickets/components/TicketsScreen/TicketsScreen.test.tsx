jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { CartProvider } from '../../../cart/context/CartContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import {
  TicketsDataProvider,
  useTicketsData,
} from '../../context/TicketsDataContext';
import { TICKET_CATEGORIES } from '../../types';
import { TicketsScreen } from './TicketsScreen';
import { pressSelectTrigger } from '../../../../components/AppSelect/testing';

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  router: {
    push: jest.fn(),
    replace: jest.fn(),
  },
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  setItemQuantity: jest.fn().mockResolvedValue({ ok: true, synced: false }),
  removeItemFromCart: jest.fn().mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({
    user: null,
    uid: null,
    role: null,
    isLoading: false,
    isAuthenticated: false,
    sessionEndedReason: null,
    setRole: jest.fn(),
    getIdToken: jest.fn(),
    clearSession: jest.fn(),
    dismissSessionEndedNotice: jest.fn(),
    retryRestore: jest.fn(),
  }),
}));

jest.mock('../../../cart/services/cartStorage', () => ({
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
}));

const mockPush = router.push as jest.Mock;

async function renderScreen(role: 'chef' | 'user', isCompact = false) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider>
          <CartProvider>
            <TicketsDataProvider>
              <TicketsScreen role={role} isCompact={isCompact} />
            </TicketsDataProvider>
          </CartProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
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

function texts(tree: renderer.ReactTestRenderer): unknown[] {
  return tree.root.findAllByType(Text).map((node) => node.props.children);
}

describe('TicketsScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders the shared header with tickets as the active tab', async () => {
    const tree = await renderScreen('user');
    expect(exists(tree, 'app-header')).toBe(true);
    expect(exists(tree, 'nav-tickets')).toBe(true);
    // Greeting comes from existing role strings via AppHeader.
    expect(texts(tree)).toContain(strings.menu.userGreetingTitle);
  });

  it('renders one filter pill per ticket category with Electrician first', async () => {
    const tree = await renderScreen('user');
    for (const category of TICKET_CATEGORIES) {
      expect(exists(tree, `category-pill-${category.id}`)).toBe(true);
    }
    const firstCategory = TICKET_CATEGORIES[0]!;
    const first = findOne(tree, `category-pill-${firstCategory.id}`);
    expect(first.props.accessibilityState.selected).toBe(true);
  });

  it('lists only the seeded electrician tickets by default', async () => {
    const tree = await renderScreen('user');
    expect(exists(tree, 'ticket-card-seed-1')).toBe(true);
    expect(exists(tree, 'ticket-card-seed-5')).toBe(true);
    expect(exists(tree, 'ticket-card-seed-2')).toBe(false);
  });

  it('filters the list when another category pill is selected', async () => {
    const tree = await renderScreen('user');
    await act(async () => {
      findOne(tree, 'category-pill-plumber').props.onPress();
    });
    expect(exists(tree, 'ticket-card-seed-2')).toBe(true);
    expect(exists(tree, 'ticket-card-seed-1')).toBe(false);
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

    const chefTree = await renderScreen('chef');
    expect(exists(chefTree, 'fab-report-ticket')).toBe(true);
  });

  it('renders the bottom tab bar on compact viewports', async () => {
    const tree = await renderScreen('user', true);
    expect(exists(tree, 'bottom-tab-bar')).toBe(true);

    const wideTree = await renderScreen('user', false);
    expect(exists(wideTree, 'bottom-tab-bar')).toBe(false);
  });

  it('navigates to menu and orders through the shared nav handlers', async () => {
    const tree = await renderScreen('user');
    await act(async () => {
      findOne(tree, 'nav-menu').props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/menu');

    await act(async () => {
      findOne(tree, 'nav-orders').props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/orders');
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it('opens the report dialog from the fab and creates a ticket on submit', async () => {
    const tree = await renderScreen('user');

    expect(exists(tree, 'report-modal')).toBe(false);
    await act(async () => {
      findOne(tree, 'fab-report-ticket').props.onPress();
    });
    expect(exists(tree, 'report-modal')).toBe(true);

    await act(async () => {
      findOne(tree, 'report-submit').props.onPress();
    });
    expect(exists(tree, 'report-error-title')).toBe(true);
    expect(exists(tree, 'ticket-card-seed-6-new')).toBe(false);

    await act(async () => {
      findOne(tree, 'report-title').props.onChangeText('Leaky tap');
    });
    await act(async () => {
      findOne(tree, 'report-location').props.onChangeText('Kitchen sink');
    });
    await pressSelectTrigger(tree, 'report-category');
    await act(async () => {
      findOne(tree, 'report-category-option-plumber').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'report-submit').props.onPress();
    });
    expect(exists(tree, 'report-modal')).toBe(false);

    await act(async () => {
      findOne(tree, 'category-pill-plumber').props.onPress();
    });
    const cardTexts = texts(tree).map(String).join('|');
    expect(cardTexts).toContain('Leaky tap');
    expect(cardTexts).toContain(strings.tickets.statusOpen);
    expect(cardTexts).toContain('Just now');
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

    for (const category of TICKET_CATEGORIES) {
      await act(async () => {
        findOne(tree, `category-pill-${category.id}`).props.onPress();
      });
      expect(JSON.stringify(texts(tree))).not.toContain('Ghost ticket');
    }
  });

  it('lets chefs resolve an open ticket from the screen', async () => {
    const tree = await renderScreen('chef');
    const openPill = 'resolve-seed-1';
    expect(exists(tree, openPill)).toBe(true);

    await act(async () => {
      findOne(tree, openPill).props.onPress();
    });

    // Seed-1 is electrician — still on this tab, now Resolved.
    const badge = findOne(tree, 'ticket-status-seed-1');
    expect(badge.findByType(Text).props.children).toBe(
      strings.tickets.statusResolved,
    );
    // No further resolve action for the resolved ticket.
    expect(exists(tree, openPill)).toBe(false);
  });

  it('offers chefs resolve actions only within the visible category', async () => {
    const tree = await renderScreen('chef');
    expect(exists(tree, 'resolve-seed-1')).toBe(true); // electrician tab
    await act(async () => {
      findOne(tree, 'category-pill-cleaner').props.onPress();
    });
    expect(exists(tree, 'resolve-seed-1')).toBe(false);
    // Cleaner seed is Open too — it gets its own scoped resolve pill.
    expect(exists(tree, 'resolve-seed-3')).toBe(true);
  });

  it('never shows resolve actions to users', async () => {
    const tree = await renderScreen('user');
    expect(exists(tree, 'resolve-seed-1')).toBe(false);
    expect(exists(tree, 'resolve-seed-2')).toBe(false);
  });

  it('keeps both roles reading the same collection (shared state)', async () => {
    let tree!: renderer.ReactTestRenderer;
    let reporter!: ReturnType<typeof useTicketsData>;
    function Reporter() {
      reporter = useTicketsData();
      return null;
    }
    await act(async () => {
      tree = renderer.create(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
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
      reporter.reportTicket({
        title: 'New crack',
        location: 'Wall',
        category: 'other',
      });
    });
    await act(async () => {
      findOne(tree, 'category-pill-other').props.onPress();
    });
    // Chef immediately sees the ticket reported through the same collection.
    const cards = new Set(
      tree.root
        .findAll((node) =>
          String(node.props.testID ?? '').startsWith('ticket-card-'),
        )
        .map((node) => node.props.testID),
    );
    expect(cards.size).toBe(1);
  });
});
