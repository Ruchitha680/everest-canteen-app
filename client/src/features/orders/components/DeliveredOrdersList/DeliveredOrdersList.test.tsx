import { act } from 'react';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { DeliveredOrdersList } from './DeliveredOrdersList';

jest.mock('../OrderCard/OrderCard', () => ({
  OrderCard: ({ order }: { order: { orderId: string } }) => order.orderId,
}));

function makeOrder(orderId: string): OrderSummary {
  return { orderId } as unknown as OrderSummary;
}

async function renderList(orders: OrderSummary[], loaded = true) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <DeliveredOrdersList orders={orders} loaded={loaded} />
      </ThemeProvider>,
    );
  });
  return tree;
}

function rowLayers(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll(
    (node) =>
      node.props.entering !== undefined && node.props.layout !== undefined,
  );
}

describe('DeliveredOrdersList row animations', () => {
  // LayoutAnimation is native-only, so these rows carry Reanimated transitions
  // to keep insert/remove animated on Web as well as Android.
  it('animates rows in, out and across so Web matches Android', async () => {
    const tree = await renderList([
      makeOrder('ord-1'),
      makeOrder('ord-2'),
      makeOrder('ord-3'),
    ]);

    const rows = rowLayers(tree);
    expect(rows.length).toBeGreaterThanOrEqual(3);

    for (const row of rows) {
      expect(row.props.entering).toBeDefined();
      expect(row.props.exiting).toBeDefined();
      expect(row.props.layout).toBeDefined();
    }
  });

  it('still renders the empty state without any animated rows', async () => {
    const tree = await renderList([]);

    expect(
      tree.root.findByProps({ testID: 'orders-delivered-empty' }),
    ).toBeDefined();
    expect(rowLayers(tree).length).toBe(0);
  });

  it('keeps the loading indicator ahead of the rows', async () => {
    const tree = await renderList([], false);

    expect(
      tree.root.findByProps({ testID: 'orders-delivered-loading' }),
    ).toBeDefined();
  });
});
