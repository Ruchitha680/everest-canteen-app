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
        ...extra,
      },
    ]),
  );
}

async function renderList({
  queue = [],
  delivered = [],
  cancelled = [],
  queueTab = 'pending' as QueueTab,
}: {
  queue?: OrderSummary[];
  delivered?: OrderSummary[];
  cancelled?: OrderSummary[];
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
            cancelledList={cancelled}
            queueTestIds={testIdsFor(queue)}
            deliveredTestIds={testIdsFor(delivered)}
            cancelledTestIds={testIdsFor(cancelled)}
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
  const BLOCK = 'kitchen-cooking-request-ORD-2222';
  const TOGGLE = 'kitchen-cooking-request-toggle-ORD-2222';

  it('shows the instructions straight away on the incoming chef card', async () => {
    const tree = await renderList({
      queue: [{ ...QUEUE_ORDER, cookingRequest: 'less spicy, no onions' }],
    });

    expect(
      tree.root.findByProps({ testID: BLOCK }).findByProps({
        children: 'less spicy, no onions',
      }),
    ).toBeDefined();
    expect(() => tree.root.findByProps({ testID: TOGGLE })).toThrow();
  });

  it('places the instructions below the item lines', async () => {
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
    expect(
      tree.root.findByProps({ testID: BLOCK }).findByProps({
        children: 'less spicy',
      }),
    ).toBeDefined();
    expect(labelCount(tree, strings.orders.cookingRequestLabel)).toBe(0);
  });

  it('shows no request block for an incoming order without one', async () => {
    const tree = await renderList({ queue: [QUEUE_ORDER] });

    expect(() => tree.root.findByProps({ testID: BLOCK })).toThrow();
    expect(() => tree.root.findByProps({ testID: TOGGLE })).toThrow();
  });

  it('also shows the instructions on the delivered chef card', async () => {
    const tree = await renderList({
      queueTab: 'delivered',
      delivered: [
        { ...QUEUE_ORDER, status: 'Done', cookingRequest: 'extra spicy' },
      ],
    });

    expect(tree.root.findByProps({ children: 'extra spicy' })).toBeDefined();
    expect(() => tree.root.findByProps({ testID: TOGGLE })).toThrow();
  });

  it('keeps the instructions alongside the chef action buttons', async () => {
    const tree = await renderList({
      queue: [{ ...QUEUE_ORDER, cookingRequest: 'no onions' }],
    });

    expect(
      tree.root.findByProps({ testID: 'mark-done-ORD-2222' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: BLOCK }).findByProps({
        children: 'no onions',
      }),
    ).toBeDefined();
  });
});
