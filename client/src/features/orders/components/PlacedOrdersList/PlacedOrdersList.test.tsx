import renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { PlacedOrdersList } from './PlacedOrdersList';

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
        <PlacedOrdersList orders={orders} />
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

describe('PlacedOrdersList cooking request', () => {
  const TOGGLE = 'cooking-request-toggle-ORD-2633';

  function reveal(tree: renderer.ReactTestRenderer, testID = TOGGLE) {
    return act(async () => {
      tree.root.findByProps({ testID }).props.onPress();
    });
  }

  it('hides the request until the user opens it', async () => {
    const tree = await renderList([
      { ...ORDER, cookingRequest: 'less spicy, no onions' },
    ]);

    expect(() =>
      tree.root.findByProps({ testID: 'cooking-request' }),
    ).toThrow();
  });

  it('reveals the order-level request when the user taps the button', async () => {
    const tree = await renderList([
      { ...ORDER, cookingRequest: 'less spicy, no onions' },
    ]);

    await reveal(tree);

    const block = tree.root.findByProps({ testID: 'cooking-request' });
    expect(
      block.findByProps({ children: 'less spicy, no onions' }),
    ).toBeDefined();
  });

  it('shows the request once per order, not once per line', async () => {
    const tree = await renderList([
      { ...ORDER, cookingRequest: 'less spicy, no onions' },
    ]);

    expect(labelCount(tree, strings.orders.cookingRequestLabel)).toBe(1);
    expect(tree.root.findAllByType(Text).length).toBeGreaterThan(0);
  });

  it('shows no request button for an order placed without one', async () => {
    const tree = await renderList([ORDER]);

    expect(() => tree.root.findByProps({ testID: TOGGLE })).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'cooking-request' }),
    ).toThrow();
  });

  it('keeps the request button beside the cancel button', async () => {
    mockRefundFeature.mockReturnValue(true);
    const onCancelOrder = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <PlacedOrdersList
            orders={[
              { ...ORDER, status: 'Confirmed', cookingRequest: 'no onions' },
            ]}
            onCancelOrder={onCancelOrder}
          />
        </ThemeProvider>,
      );
    });

    expect(
      tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }),
    ).toBeDefined();
    await reveal(tree);
    expect(tree.root.findByProps({ testID: 'cooking-request' })).toBeDefined();
    mockRefundFeature.mockReturnValue(false);
  });
});
