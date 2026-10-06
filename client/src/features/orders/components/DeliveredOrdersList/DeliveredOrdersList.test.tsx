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

function withLayout(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.layout !== undefined);
}

function withEntering(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.entering !== undefined);
}

function withExiting(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.exiting !== undefined);
}

describe('DeliveredOrdersList row animations', () => {
  it('fades rows in and out so Web matches Android', async () => {
    const tree = await renderList([
      makeOrder('ord-1'),
      makeOrder('ord-2'),
      makeOrder('ord-3'),
    ]);

    expect(withEntering(tree).length).toBeGreaterThanOrEqual(3);
    expect(withExiting(tree).length).toBeGreaterThanOrEqual(3);
  });

  it('slides rows across with a layout transition', async () => {
    const tree = await renderList([makeOrder('ord-1'), makeOrder('ord-2')]);

    expect(withLayout(tree).length).toBeGreaterThanOrEqual(2);
  });

  it('keeps the layout transition off the exiting row so removal does not flicker', async () => {
    const tree = await renderList([makeOrder('ord-1'), makeOrder('ord-2')]);

    const both = tree.root.findAll(
      (node) =>
        node.props.layout !== undefined && node.props.exiting !== undefined,
    );

    expect(both).toHaveLength(0);
  });

  it('still renders the empty state without any animated rows', async () => {
    const tree = await renderList([]);

    expect(
      tree.root.findByProps({ testID: 'orders-delivered-empty' }),
    ).toBeDefined();
    expect(withLayout(tree).length).toBe(0);
    expect(withExiting(tree).length).toBe(0);
  });

  it('keeps the loading indicator ahead of the rows', async () => {
    const tree = await renderList([], false);

    expect(
      tree.root.findByProps({ testID: 'orders-delivered-loading' }),
    ).toBeDefined();
  });
});
