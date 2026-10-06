import renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { TicketsDataProvider } from '../../../tickets/context/TicketsDataContext';
import type { OrderSummary } from '../../../orders/types';
import type { QueueTab } from '../../hooks/useKitchenQueueScreen';
import { KitchenOrderList } from './KitchenOrderList';

jest.mock('../../../tickets/services/userNameResolver', () => ({
  resolveUserContact: jest.fn().mockResolvedValue({}),
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({ getIdToken: () => Promise.resolve('test-token') }),
}));

jest.mock('../../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: false },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

const QUEUE_ORDER: OrderSummary = {
  orderId: 'ORD-2222',
  uid: 'user-a',
  status: 'Confirmed',
  createdAt: '2026-08-24T04:00:00.000Z',
  items: [
    {
      itemId: 'snacks-samosa',
      name: 'Samosa',
      unitPriceRupees: 20,
      quantity: 2,
      lineAmountPaise: 4000,
    },
  ],
  amountPaise: 4000,
  currency: 'INR',
};

const CONTACTS = new Map();
const MARKING = new Set<string>();
const ACCEPTING = new Set<string>();
const CANCELLING = new Set<string>();

function testIdsFor(
  orders: OrderSummary[],
  extra: Record<string, string> = {},
) {
  return new Map(
    orders.map((order) => [
      order.orderId,
      {
        root: `kitchen-order-${order.orderId}`,
        status: `kitchen-status-${order.orderId}`,
        amount: `kitchen-amount-${order.orderId}`,
        markDone: `mark-done-${order.orderId}`,
        accept: `accept-order-${order.orderId}`,
        cancel: `cancel-order-${order.orderId}`,
        cookingRequest: `kitchen-cooking-request-${order.orderId}`,
        cookingRequestToggle: `kitchen-cooking-request-toggle-${order.orderId}`,
        ...extra,
      },
    ]),
  );
}

async function renderList({
  queue = [],
  delivered = [],
  queueTab = 'pending' as QueueTab,
}: {
  queue?: OrderSummary[];
  delivered?: OrderSummary[];
  queueTab?: QueueTab;
} = {}) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <TicketsDataProvider>
          <KitchenOrderList
            isCompact={false}
            queueTab={queueTab}
            queue={queue}
            doneOrders={[]}
            deliveredList={delivered}
            queueTestIds={testIdsFor(queue)}
            deliveredTestIds={testIdsFor(delivered)}
            contacts={CONTACTS}
            markingInProgress={MARKING}
            acceptingInProgress={ACCEPTING}
            cancellingInProgress={CANCELLING}
            refundFeatureEnabled={false}
            notice={null}
            onMarkDone={jest.fn()}
            onAccept={jest.fn()}
            onCancel={jest.fn()}
          />
        </TicketsDataProvider>
      </ThemeProvider>,
    );
  });
  return tree;
}

function labelCount(tree: renderer.ReactTestRenderer, value: string): number {
  return tree.root
    .findAllByType(Text)
    .flatMap((node) =>
      Array.isArray(node.props.children)
        ? node.props.children
        : [node.props.children],
    )
    .filter((child): child is string => child === value).length;
}

describe('KitchenOrderList cooking request ("Incoming Orders")', () => {
  const TOGGLE = 'kitchen-cooking-request-toggle-ORD-2222';
  const BLOCK = 'kitchen-cooking-request-ORD-2222';

  function reveal(tree: renderer.ReactTestRenderer, testID = TOGGLE) {
    return act(async () => {
      tree.root.findByProps({ testID }).props.onPress();
    });
  }

  it('hides the request until the chef opens it', async () => {
    const tree = await renderList({
      queue: [{ ...QUEUE_ORDER, cookingRequest: 'less spicy, no onions' }],
    });

    expect(() => tree.root.findByProps({ testID: BLOCK })).toThrow();
    expect(() =>
      tree.root.findByProps({ children: 'less spicy, no onions' }),
    ).toThrow();
  });

  it('reveals the order-level request when the chef taps the button', async () => {
    const tree = await renderList({
      queue: [{ ...QUEUE_ORDER, cookingRequest: 'less spicy, no onions' }],
    });

    await reveal(tree);

    expect(
      tree.root.findByProps({ testID: BLOCK }).findByProps({
        children: 'less spicy, no onions',
      }),
    ).toBeDefined();
  });

  it('places the request button beside the username', async () => {
    const tree = await renderList({
      queue: [
        {
          ...QUEUE_ORDER,
          cookingRequest: 'less spicy',
          userName: 'UMA GUDE',
          userPhone: '+91 8123674699',
        },
      ],
    });

    expect(tree.root.findByProps({ children: 'UMA GUDE' })).toBeDefined();
    const toggle = tree.root.findByProps({ testID: TOGGLE });
    expect(toggle).toBeDefined();
    expect(labelCount(tree, strings.orders.cookingRequestLabel)).toBe(1);
  });

  it('shows no request button for an incoming order without one', async () => {
    const tree = await renderList({ queue: [QUEUE_ORDER] });

    expect(() => tree.root.findByProps({ testID: TOGGLE })).toThrow();
    expect(() => tree.root.findByProps({ testID: BLOCK })).toThrow();
  });

  it('also offers the request button on the delivered chef card', async () => {
    const tree = await renderList({
      queueTab: 'delivered',
      delivered: [
        { ...QUEUE_ORDER, status: 'Done', cookingRequest: 'extra spicy' },
      ],
    });

    await reveal(tree);
    expect(tree.root.findByProps({ children: 'extra spicy' })).toBeDefined();
  });

  it('keeps the request button alongside the chef action buttons', async () => {
    const tree = await renderList({
      queue: [{ ...QUEUE_ORDER, cookingRequest: 'no onions' }],
    });

    expect(
      tree.root.findByProps({ testID: 'mark-done-ORD-2222' }),
    ).toBeDefined();
    expect(tree.root.findByProps({ testID: TOGGLE })).toBeDefined();
  });
});
