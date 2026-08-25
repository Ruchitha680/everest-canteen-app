import renderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

import strings from '../../../../constants/strings.json';
import { lightColors as colors } from '../../../../theme/colors';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { formatOrderTimestamp } from './formatOrderTimestamp';
import { OrderCard } from './OrderCard';
import { useMenuData } from '../../../menu/context/MenuDataContext';

jest.mock('../../../menu/context/MenuDataContext', () => {
  const actual = jest.requireActual(
    '../../../menu/context/MenuDataContext',
  );
  const mockItems = [
    { id: 'breakfast-aloo-paratha', name: 'Aloo Paratha', isAvailable: true },
    { id: 'drinks-lassi', name: 'Lassi', isAvailable: true },
  ];
  return {
    ...actual,
    useMenuData: jest.fn(() => ({ items: mockItems })),
  };
});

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

async function renderCard(
  order: OrderSummary,
  props: { onMarkDone?: () => void } = {},
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <OrderCard order={order} {...props} />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('OrderCard', () => {
  it('shows the ORD reference with the Confirmed badge', async () => {
    const tree = await renderCard(ORDER);

    expect(tree.root.findByProps({ children: 'ORD-2633' })).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.confirmed }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'mark-done-ORD-2633' }),
    ).toThrow();
  });

  it('renders the chef-only mark-as-done control when a handler is given', async () => {
    const onMarkDone = jest.fn();
    const tree = await renderCard(ORDER, { onMarkDone });

    const button = tree.root.findByProps({
      testID: 'mark-done-ORD-2633',
    });
    expect(button.props.accessibilityLabel).toBe(
      `${strings.kitchen.markAsDone} ORD-2633`,
    );
    expect(
      button.findByProps({ children: strings.kitchen.markAsDone }),
    ).toBeDefined();

    act(() => {
      button.props.onPress();
    });
    expect(onMarkDone).toHaveBeenCalledTimes(1);
  });

  it('maps the Done status to the Done badge (FR-012)', async () => {
    const tree = await renderCard({ ...ORDER, status: 'Done' });

    expect(
      tree.root.findByProps({ children: strings.orders.done }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ children: strings.orders.confirmed }),
    ).toThrow();

    const badgeRow = tree.root.findByProps({ testID: 'order-status-badge' });
    expect(badgeRow.props.style[0].backgroundColor).toBe(colors.pillCream);
    expect(badgeRow.props.style[1].backgroundColor).toBe(colors.lightGreen);
    const doneBadge = tree.root.findByProps({ children: strings.orders.done });
    expect(doneBadge.props.style[0].color).toBe(colors.orangeValue);
    expect(doneBadge.props.style[1].color).toBe(colors.green);
  });

  it('labels same-day orders with Today · h:mm A', () => {
    // Pin the reference to midday so the same-day assertion cannot straddle
    // midnight when the suite runs late in the day.
    const now = new Date();
    // Anchor away from midnight so +1h cannot roll into tomorrow.
    now.setHours(10, 30, 0, 0);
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
    const rowStyle = StyleSheet.flatten(badgeRow.props.style);
    expect(rowStyle.backgroundColor).toBe(colors.pillCream);
    const badge = tree.root.findByProps({ children: strings.orders.confirmed });
    expect(StyleSheet.flatten(badge.props.style).color).toBe(
      colors.orangeValue,
    );
  });

  it('shows UNAVAILABLE badge and strikethrough for unavailable items', async () => {
    const unavailableOrder: OrderSummary = {
      ...ORDER,
      items: [
        {
          itemId: 'snacks-samosa',
          name: 'Samosa',
          unitPriceRupees: 15,
          quantity: 2,
          lineAmountPaise: 3000,
        },
      ],
      amountPaise: 3000,
    };

    jest.mocked(useMenuData).mockReturnValueOnce({
      items: [
        { id: 'snacks-samosa', name: 'Samosa', isAvailable: false },
      ],
    } as ReturnType<typeof useMenuData>);

    const tree = await renderCard(unavailableOrder);

    const label = tree.root.findByProps({ children: '2× Samosa' });
    expect(label).toBeDefined();
    expect(label.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ textDecorationLine: 'line-through' }),
      ]),
    );

    expect(
      tree.root.findByProps({
        children: strings.realtimeSync.unavailableBadge,
      }),
    ).toBeDefined();
  });

  it('shows no badge when all items are available', async () => {
    const tree = await renderCard(ORDER);

    expect(() =>
      tree.root.findByProps({
        children: strings.realtimeSync.unavailableBadge,
      }),
    ).toThrow();
  });
});
