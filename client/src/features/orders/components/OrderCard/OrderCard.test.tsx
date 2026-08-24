import renderer, { act } from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { lightColors as colors } from '../../../../theme/colors';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { formatOrderTimestamp } from './formatOrderTimestamp';
import { OrderCard } from './OrderCard';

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

async function renderCard(order: OrderSummary) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <OrderCard order={order} />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('OrderCard', () => {
  it('shows the ORD reference and the Confirmed badge', async () => {
    const tree = await renderCard(ORDER);

    expect(tree.root.findByProps({ testID: 'order-id' }).props.children).toBe(
      'ORD-2633',
    );
    expect(
      tree.root.findByProps({ children: strings.orders.confirmed }),
    ).toBeDefined();
  });

  it('labels same-day orders with Today · h:mm A', () => {
    // Pin the reference to midday so the same-day assertion cannot straddle
    // midnight when the suite runs late in the day.
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const laterToday = new Date(now);
    laterToday.setHours(13, 0, 0, 0);

    expect(formatOrderTimestamp(laterToday.toISOString(), now)).toMatch(
      /^Today · \d{1,2}:\d{2} (AM|PM)$/,
    );
  });

  it('labels older orders with their calendar date', () => {
    expect(
      formatOrderTimestamp(
        '2026-08-23T12:32:00.000Z',
        new Date('2026-08-24T03:00:00.000Z'),
      ),
    ).toBe('23 Aug 2026');
  });

  it('renders quantity-prefixed lines with rupee amounts', async () => {
    const tree = await renderCard({
      ...ORDER,
      createdAt: new Date().toISOString(),
    });

    expect(
      tree.root.findByProps({ children: '2× Aloo Paratha' }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: '₹40.00' })).toBeDefined();
    expect(tree.root.findByProps({ children: '1× Lassi' })).toBeDefined();
    expect(tree.root.findByProps({ children: '₹30.00' })).toBeDefined();
  });

  it('shows the grand total row', async () => {
    const tree = await renderCard(ORDER);

    expect(
      tree.root.findByProps({ testID: 'order-total' }).props.children,
    ).toBe('₹70.00');
  });

  it('styles the Confirmed badge with theme tokens only', async () => {
    const tree = await renderCard(ORDER);

    const badgeRow = tree.root.findByProps({ testID: 'order-status-badge' });
    expect(badgeRow.props.style.backgroundColor).toBe(colors.pillCream);
    const badge = tree.root.findByProps({ children: strings.orders.confirmed });
    expect(badge.props.style.color).toBe(colors.orangeValue);
  });
});
