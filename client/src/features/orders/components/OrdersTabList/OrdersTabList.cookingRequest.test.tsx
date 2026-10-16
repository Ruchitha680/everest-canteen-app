import renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { OrdersTabList } from './OrdersTabList';

jest.mock('../../../tickets/services/userNameResolver', () => ({
  resolveUserContact: jest.fn().mockResolvedValue({}),
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({ getIdToken: () => Promise.resolve('test-token') }),
}));

const mockRefundFeature = jest.fn(() => false);

jest.mock('../../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: mockRefundFeature() },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

const ORDER: OrderSummary = {
  orderId: 'ORD-2633',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [
    {
      itemId: 'breakfast-aloo-paratha',
      name: 'Aloo Paratha',
      unitPriceRupees: 20,
      quantity: 2,
      lineAmountPaise: 4000,
    },
    {
      itemId: 'drinks-lassi',
      name: 'Lassi',
      unitPriceRupees: 30,
      quantity: 1,
      lineAmountPaise: 3000,
    },
  ],
  amountPaise: 7000,
  currency: 'INR',
};

async function renderList(orders: OrderSummary[]) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <OrdersTabList
          orders={orders}
          loaded
          emptyMessage={strings.orders.activeEmpty}
          testIDPrefix="orders-active"
        />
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

function requestBlockCount(tree: renderer.ReactTestRenderer): number {
  return tree.root
    .findAll((node) => node.props.testID === 'cooking-request')
    .filter((node) => typeof node.type === 'string').length;
}

describe('OrdersTabList cooking request', () => {
  it('shows the request below the items right away', async () => {
    const tree = await renderList([
      { ...ORDER, cookingRequest: 'less spicy, no onions' },
    ]);

    const block = tree.root.findByProps({ testID: 'cooking-request' });
    expect(
      block.findByProps({ children: 'less spicy, no onions' }),
    ).toBeDefined();
  });

  it('shows the request once per order, not once per line', async () => {
    const tree = await renderList([
      { ...ORDER, cookingRequest: 'less spicy, no onions' },
    ]);

    expect(labelCount(tree, strings.orders.cookingRequestLabel)).toBe(0);
    expect(tree.root.findAllByType(Text).length).toBeGreaterThan(0);
    expect(requestBlockCount(tree)).toBe(1);
  });

  it('shows no request block for an order placed without one', async () => {
    const tree = await renderList([ORDER]);

    expect(() =>
      tree.root.findByProps({ testID: 'cooking-request' }),
    ).toThrow();
  });

  it('keeps the cancel button for an order carrying a request', async () => {
    mockRefundFeature.mockReturnValue(true);
    const onCancelOrder = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <OrdersTabList
            orders={[
              { ...ORDER, status: 'Confirmed', cookingRequest: 'no onions' },
            ]}
            loaded
            emptyMessage={strings.orders.activeEmpty}
            testIDPrefix="orders-active"
            onCancelOrder={onCancelOrder}
          />
        </ThemeProvider>,
      );
    });

    expect(
      tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }),
    ).toBeDefined();
    expect(tree.root.findByProps({ testID: 'cooking-request' })).toBeDefined();
    mockRefundFeature.mockReturnValue(false);
  });
});
