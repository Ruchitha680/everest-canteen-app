import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { OrdersTabList } from './OrdersTabList';

jest.mock('../OrderCard/OrderCard', () => ({
  OrderCard: ({ order }: { order: { orderId: string } }) => order.orderId,
}));

function makeOrder(orderId: string): OrderSummary {
  return { orderId } as unknown as OrderSummary;
}

async function renderList(
  props: Partial<React.ComponentProps<typeof OrdersTabList>> = {},
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <OrdersTabList
          orders={[]}
          loaded
          emptyMessage="Nothing here"
          testIDPrefix="orders-delivered"
          {...props}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function withEntering(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.entering !== undefined);
}

function withExiting(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.exiting !== undefined);
}

function withLayout(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.layout !== undefined);
}

describe('OrdersTabList', () => {
  it('fades animated rows in and out so Web matches Android', async () => {
    const tree = await renderList({
      orders: [makeOrder('ord-1'), makeOrder('ord-2'), makeOrder('ord-3')],
      animateRows: true,
    });

    expect(withEntering(tree).length).toBeGreaterThanOrEqual(3);
    expect(withExiting(tree).length).toBeGreaterThanOrEqual(3);
  });

  it('keeps layout animations off the rows so a tab reveal never slides the list', async () => {
    const tree = await renderList({
      orders: [makeOrder('ord-1'), makeOrder('ord-2')],
      animateRows: true,
    });

    expect(withLayout(tree)).toHaveLength(0);
  });

  it('renders plain rows without animations when animateRows is off', async () => {
    const tree = await renderList({
      orders: [makeOrder('ord-1'), makeOrder('ord-2')],
    });

    expect(withEntering(tree)).toHaveLength(0);
    expect(withExiting(tree)).toHaveLength(0);
  });

  it('shows the empty state without any animated rows', async () => {
    const tree = await renderList({ animateRows: true });

    expect(
      tree.root.findByProps({ testID: 'orders-delivered-empty' }),
    ).toBeDefined();
    expect(withLayout(tree)).toHaveLength(0);
    expect(withExiting(tree)).toHaveLength(0);
  });

  it('shows the loading indicator while not loaded', async () => {
    const tree = await renderList({ loaded: false });

    expect(
      tree.root.findByProps({ testID: 'orders-delivered-loading' }),
    ).toBeDefined();
  });
});
