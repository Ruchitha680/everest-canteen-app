import renderer, { act } from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';
import strings from '../../../../constants/strings.json';
import { darkColors, lightColors as colors } from '../../../../theme/colors';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { formatOrderTimestamp } from './formatOrderTimestamp';
import { OrderCard } from './OrderCard';
import { resolveUserContact } from '../../../tickets/services/userNameResolver';

jest.mock('../../../tickets/services/userNameResolver', () => ({
  resolveUserContact: jest.fn(),
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({ getIdToken: () => Promise.resolve('test-token') }),
}));

let mockRefundFeature = false;
jest.mock('../../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: mockRefundFeature },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

const mockResolveUserContact = jest.mocked(resolveUserContact);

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
  props: {
    onMarkDone?: () => void;
    markingDone?: boolean;
    contact?: import('../../../tickets/services/userNameResolver').UserContact;
    showContact?: boolean;
    showStatusActions?: boolean;
    onAccept?: () => void;
    onCancel?: () => void;
    accepting?: boolean;
    cancelling?: boolean;
    footerButton?: import('./OrderCard').OrderCardFooterButton;
    cancelledRefundView?: boolean;
  } = {},
  colorScheme: 'light' | 'dark' = 'light',
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <OrderCard order={order} {...props} />
      </ThemeProvider>,
    );
  });
  return tree;
}

function occurrencesOf(
  tree: renderer.ReactTestRenderer,
  value: string,
): number {
  return tree.root
    .findAllByType(Text)
    .flatMap((node) =>
      Array.isArray(node.props.children)
        ? node.props.children
        : [node.props.children],
    )
    .filter((child): child is string => child === value).length;
}

beforeEach(() => {
  mockResolveUserContact.mockReset();
  mockResolveUserContact.mockResolvedValue({});
  mockRefundFeature = false;
});

describe('OrderCard', () => {
  it('shows the bank reference on a processed cancelled refund when available', async () => {
    const order: OrderSummary = {
      ...ORDER,
      status: 'Cancelled',
      refundStatus: 'processed',
      refundBankReferenceNumber: 'UTR408712345678',
    };
    const tree = await renderCard(order, { cancelledRefundView: true });

    expect(
      tree.root.findByProps({
        testID: `refund-bank-reference-${order.orderId}`,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.refundReferenceLabel }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: 'UTR408712345678' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.refundProcessedTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({
        children: strings.orders.refundProcessedFootnote,
      }),
    ).toBeDefined();
  });

  it('shows the initiated status while a refund is pending', async () => {
    const order: OrderSummary = {
      ...ORDER,
      status: 'Cancelled',
      refundStatus: 'pending',
    };
    const tree = await renderCard(order, { cancelledRefundView: true });

    expect(
      tree.root.findByProps({ children: strings.orders.refundInitiatedTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.refundInitiatedBody }),
    ).toBeDefined();
  });

  it('keeps the bank reference empty and hides the Razorpay refund id when no bank reference is available', async () => {
    const order: OrderSummary = {
      ...ORDER,
      status: 'Cancelled',
      refundStatus: 'processed',
      refundId: 'rfnd_test123',
    };
    const tree = await renderCard(order, { cancelledRefundView: true });

    expect(
      tree.root.findAllByProps({
        testID: `refund-bank-reference-${order.orderId}`,
      }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({
        testID: `refund-provider-id-${order.orderId}`,
      }),
    ).toHaveLength(0);
    expect(tree.root.findAllByProps({ children: 'rfnd_test123' })).toHaveLength(
      0,
    );
    expect(
      tree.root.findByProps({
        children: strings.orders.refundReferenceMissingFootnote,
      }),
    ).toBeDefined();
  });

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

  it('renders the chef-only mark-as-delivered control when a handler is given', async () => {
    const onMarkDone = jest.fn();
    const tree = await renderCard(ORDER, {
      onMarkDone,
      showStatusActions: true,
    });

    const button = tree.root.findByProps({
      testID: 'mark-done-ORD-2633',
    });
    expect(button.props.accessibilityLabel).toBe(
      `${strings.kitchen.markAsDelivered} ORD-2633`,
    );
    expect(
      button.findByProps({ children: strings.kitchen.markAsDelivered }),
    ).toBeDefined();

    act(() => {
      button.props.onPress();
    });
    expect(onMarkDone).toHaveBeenCalledTimes(1);
  });

  it('shows only the loader while marking an order delivered', async () => {
    const tree = await renderCard(ORDER, {
      onMarkDone: jest.fn(),
      markingDone: true,
      showStatusActions: true,
    });
    const button = tree.root.findByProps({
      testID: 'mark-done-ORD-2633',
    });

    expect(
      button.findByProps({ testID: 'order-action-loading' }),
    ).toBeDefined();
    expect(
      button.findAllByProps({ children: strings.kitchen.markAsDelivered }),
    ).toHaveLength(0);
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
    const now = new Date();
    now.setHours(10, 30, 0, 0);
    const laterToday = new Date(now);
    laterToday.setHours(13, 0, 0, 0);

    expect(formatOrderTimestamp(laterToday.toISOString(), now)).toMatch(
      /^Today · \d{1,2}:\d{2} (AM|PM)$/,
    );
  });

  it('labels older orders with their calendar date and clock time', () => {
    const now = new Date(2026, 7, 24, 10, 0, 0, 0);
    const earlier = new Date(2026, 7, 23, 18, 42, 0, 0);

    expect(formatOrderTimestamp(earlier.toISOString(), now)).toBe(
      '23 Aug 2026 · 6:42 PM',
    );
  });

  it('always includes the clock time across AM/PM and midnight boundaries', () => {
    const now = new Date(2026, 7, 24, 10, 0, 0, 0);
    const cases: Array<[Date, string]> = [
      [new Date(2026, 7, 22, 0, 5, 0, 0), '22 Aug 2026 · 12:05 AM'],
      [new Date(2026, 7, 22, 12, 5, 0, 0), '22 Aug 2026 · 12:05 PM'],
      [new Date(2026, 7, 22, 23, 59, 0, 0), '22 Aug 2026 · 11:59 PM'],
    ];

    for (const [date, expected] of cases) {
      expect(formatOrderTimestamp(date.toISOString(), now)).toBe(expected);
    }
  });

  it('renders every calendar month with the correct short name', () => {
    const now = new Date(2026, 7, 24, 10, 0, 0, 0);
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];

    months.forEach((month, index) => {
      const date = new Date(2025, index, 10, 14, 5, 0, 0);
      expect(formatOrderTimestamp(date.toISOString(), now)).toBe(
        `10 ${month} 2025 · 2:05 PM`,
      );
    });
  });

  it('keeps the clock time when an order crosses a year boundary', () => {
    const now = new Date(2026, 5, 15, 12, 0, 0, 0);
    const cases: Array<[Date, string]> = [
      [new Date(2025, 11, 31, 23, 59, 0, 0), '31 Dec 2025 · 11:59 PM'],
      [new Date(2026, 0, 1, 0, 1, 0, 0), '1 Jan 2026 · 12:01 AM'],
    ];

    for (const [date, expected] of cases) {
      expect(formatOrderTimestamp(date.toISOString(), now)).toBe(expected);
    }
  });

  it('renders a leap-day order with the correct date and time', () => {
    expect(
      formatOrderTimestamp(
        new Date(2028, 1, 29, 9, 7, 0, 0).toISOString(),
        new Date(2026, 5, 15, 12, 0, 0, 0),
      ),
    ).toBe('29 Feb 2028 · 9:07 AM');
  });

  it('switches from Today to the full date exactly at local midnight', () => {
    const now = new Date(2026, 5, 15, 12, 0, 0, 0);
    const lastMoment = new Date(2026, 5, 15, 23, 59, 59, 999);
    const firstMoment = new Date(2026, 5, 16, 0, 0, 0, 0);

    expect(formatOrderTimestamp(lastMoment.toISOString(), now)).toBe(
      'Today · 11:59 PM',
    );
    expect(formatOrderTimestamp(firstMoment.toISOString(), now)).toBe(
      '16 Jun 2026 · 12:00 AM',
    );
  });

  it('shows date and time for a future-dated order', () => {
    expect(
      formatOrderTimestamp(
        new Date(2026, 5, 16, 7, 45, 0, 0).toISOString(),
        new Date(2026, 5, 15, 12, 0, 0, 0),
      ),
    ).toBe('16 Jun 2026 · 7:45 AM');
  });

  it('renders a past order timestamp with both date and time', async () => {
    const placedAt = new Date();
    placedAt.setFullYear(placedAt.getFullYear() - 1);
    placedAt.setMonth(5, 1);
    placedAt.setHours(18, 42, 0, 0);
    const expected = `1 Jun ${placedAt.getFullYear()} · 6:42 PM`;

    const tree = await renderCard({
      ...ORDER,
      createdAt: placedAt.toISOString(),
    });

    expect(tree.root.findByProps({ children: expected })).toBeDefined();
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

  it('renders the order lines in the bold weight', async () => {
    const tree = await renderCard(ORDER);

    const bold = getTheme('light').typography.family.bold;

    const label = tree.root.findByProps({ children: '2× Aloo Paratha' });
    const labelStyle = StyleSheet.flatten(label.props.style);
    expect(labelStyle.fontFamily).toBe(bold);

    const amount = tree.root.findByProps({ children: '₹40.00' });
    const amountStyle = StyleSheet.flatten(amount.props.style);
    expect(amountStyle.fontFamily).toBe(bold);
    expect(amountStyle.color).toBe(labelStyle.color);
  });

  it('replaces the total row with a footer action', async () => {
    const onPress = jest.fn();
    const tree = await renderCard(ORDER, {
      footerButton: {
        label: strings.orders.cancelOrderAction,
        accessibilityLabel: `Cancel order ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'cancel',
        onPress,
      },
    });

    expect(() => tree.root.findByProps({ testID: 'order-total' })).toThrow();
    expect(() =>
      tree.root.findByProps({ children: strings.orders.totalLabel }),
    ).toThrow();

    const button = tree.root.findByProps({ testID: 'order-footer-action' });
    expect(
      button.findByProps({ children: strings.orders.cancelOrderAction }),
    ).toBeDefined();

    act(() => {
      button.props.onPress();
    });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows a disabled cancel action without the placed status badge', async () => {
    const tree = await renderCard(ORDER, {
      showStatusActions: true,
      onCancel: jest.fn(),
      footerButton: {
        label: strings.orders.cancelOrderAction,
        accessibilityLabel: `Cancel order ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'cancel',
        onPress: jest.fn(),
        disabled: true,
      },
    });

    expect(
      tree.root.findByProps({ testID: 'order-footer-action' }).props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(() =>
      tree.root.findByProps({ testID: `cancel-order-${ORDER.orderId}` }),
    ).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'order-status-badge' }),
    ).toThrow();
  });

  it('shows the busy label in the footer action while cancelling', async () => {
    const tree = await renderCard(ORDER, {
      footerButton: {
        label: strings.orders.cancelOrderAction,
        busyLabel: strings.kitchen.cancelling,
        accessibilityLabel: `Cancel order ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'cancel',
        onPress: jest.fn(),
        busy: true,
      },
    });

    expect(
      tree.root.findByProps({ children: strings.kitchen.cancelling }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'order-footer-action' }).props
        .accessibilityState.busy,
    ).toBe(true);
  });

  it('styles the Reorder footer action as a full-width gold button', async () => {
    const tree = await renderCard(ORDER, {
      footerButton: {
        label: strings.orders.reorderAction,
        accessibilityLabel: `Reorder ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'accent',
        onPress: jest.fn(),
      },
    });

    const button = tree.root.findByProps({ testID: 'order-footer-action' });
    const style = StyleSheet.flatten(button.props.style({ pressed: false }));
    expect(style.backgroundColor).toBe(colors.orderReorderBg);
    expect(style.width).toBe('100%');
    expect(style.borderWidth).toBe(0);
    expect(style.height).toBe(
      getTheme('light').dimensions.orderReorderButtonHeight,
    );
    const label = button.findByProps({
      children: strings.orders.reorderAction,
    });
    expect(StyleSheet.flatten(label.props.style).color).toBe(
      colors.textOnAccent,
    );
    expect(StyleSheet.flatten(label.props.style).fontFamily).toBe(
      getTheme('light').typography.family.bold,
    );
  });

  it('styles the flat Reorder footer action the same as other Reorder buttons', async () => {
    const tree = await renderCard(ORDER, {
      footerButton: {
        label: strings.orders.reorderAction,
        accessibilityLabel: `Reorder ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'plain',
        onPress: jest.fn(),
      },
    });

    const button = tree.root.findByProps({ testID: 'order-footer-action' });
    const buttonStyle = StyleSheet.flatten(
      button.props.style({ pressed: false }),
    );
    expect(buttonStyle.backgroundColor).toBe(colors.orderReorderBg);
    expect(buttonStyle.borderWidth).toBe(0);

    const label = button.findByProps({
      children: strings.orders.reorderAction,
    });
    expect(StyleSheet.flatten(label.props.style).color).toBe(
      colors.textOnAccent,
    );
  });

  it('keeps the Reorder colors high-contrast in the dark theme', async () => {
    const tree = await renderCard(
      ORDER,
      {
        footerButton: {
          label: strings.orders.reorderAction,
          accessibilityLabel: `Reorder ${ORDER.orderId}`,
          testID: 'order-footer-action',
          tone: 'plain',
          onPress: jest.fn(),
        },
      },
      'dark',
    );

    const button = tree.root.findByProps({ testID: 'order-footer-action' });
    const style = StyleSheet.flatten(button.props.style({ pressed: false }));
    const label = button.findByProps({
      children: strings.orders.reorderAction,
    });

    expect(style.backgroundColor).toBe(darkColors.orderReorderBg);
    expect(StyleSheet.flatten(label.props.style).color).toBe(
      darkColors.textOnAccent,
    );
  });

  it('keeps Reorder disabled behavior with muted colors', async () => {
    const tree = await renderCard(ORDER, {
      footerButton: {
        label: strings.orders.reorderAction,
        accessibilityLabel: `Reorder ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'plain',
        onPress: jest.fn(),
        disabled: true,
      },
    });

    const button = tree.root.findByProps({ testID: 'order-footer-action' });
    const style = StyleSheet.flatten(button.props.style({ pressed: false }));
    expect(button.props.disabled).toBe(true);
    expect(style.backgroundColor).toBe(colors.disabledSurface);

    const label = button.findByProps({
      children: strings.orders.reorderAction,
    });
    expect(StyleSheet.flatten(label.props.style).color).toBe(colors.disabled);
  });

  it('styles the Cancel order footer action with black ink', async () => {
    const tree = await renderCard(ORDER, {
      footerButton: {
        label: strings.orders.cancelOrderAction,
        accessibilityLabel: `Cancel order ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'cancel',
        onPress: jest.fn(),
      },
    });

    expect(colors.cancelInk).toBe('#000000');

    const button = tree.root.findByProps({ testID: 'order-footer-action' });
    const buttonStyle = StyleSheet.flatten(
      button.props.style({ pressed: false }),
    );
    expect(buttonStyle.borderColor).toBe('#000000');

    const label = button.findByProps({
      children: strings.orders.cancelOrderAction,
    });
    expect(StyleSheet.flatten(label.props.style).color).toBe('#000000');
  });

  it('renders the animated arc for a busy Cancel order action', async () => {
    const tree = await renderCard(ORDER, {
      footerButton: {
        label: strings.orders.cancelOrderAction,
        busyLabel: strings.kitchen.cancelling,
        accessibilityLabel: `Cancel order ${ORDER.orderId}`,
        testID: 'order-footer-action',
        tone: 'cancel',
        onPress: jest.fn(),
        busy: true,
      },
    });

    expect(
      tree.root.findByProps({ testID: 'order-action-loading' }),
    ).toBeDefined();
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

  it('shows placed order items without menu availability styling', async () => {
    const tree = await renderCard(ORDER);

    const label = tree.root.findByProps({ children: '2× Aloo Paratha' });
    expect(label).toBeDefined();
    expect(label.props.style).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ textDecorationLine: 'line-through' }),
      ]),
    );

    expect(() =>
      tree.root.findByProps({
        children: strings.realtimeSync.unavailableBadge,
      }),
    ).toThrow();
  });

  it('shows the snapshotted user name and phone below the header', async () => {
    const tree = await renderCard({
      ...ORDER,
      userName: 'UMA MAHESWARI GUDE',
      userPhone: '+91 8123674699',
    });

    expect(
      tree.root.findByProps({ children: 'UMA MAHESWARI GUDE' }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: '+91 8123674699' })).toBeDefined();
    expect(mockResolveUserContact).not.toHaveBeenCalled();
  });

  it('resolves missing contact from the order uid in a single lookup', async () => {
    mockResolveUserContact.mockResolvedValue({
      name: 'UMA MAHESWARI GUDE',
      phone: '+91 8123674699',
    });
    const tree = await renderCard({ ...ORDER, userName: undefined });

    expect(mockResolveUserContact).toHaveBeenCalledWith('user-1', 'test-token');
    expect(
      tree.root.findByProps({ children: 'UMA MAHESWARI GUDE' }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: '+91 8123674699' })).toBeDefined();
  });

  it('prefers an explicit contact prop over snapshotted order data', async () => {
    const tree = await renderCard(
      {
        ...ORDER,
        userName: 'Different Name',
        userPhone: '9999999999',
      },
      {
        contact: { name: 'Ruchithaa', phone: '+91 8123674699' },
      },
    );

    expect(tree.root.findByProps({ children: 'Ruchithaa' })).toBeDefined();
    expect(tree.root.findByProps({ children: '+91 8123674699' })).toBeDefined();
    expect(
      tree.root.findAllByProps({ children: 'Different Name' }),
    ).toHaveLength(0);
  });

  it('shows a phone fallback when resolution finds no phone', async () => {
    mockResolveUserContact.mockResolvedValue({ name: 'Only A Name' });
    const tree = await renderCard({ ...ORDER, userName: 'Only A Name' });

    expect(tree.root.findByProps({ children: 'Only A Name' })).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.noPhoneOnFile }),
    ).toBeDefined();
  });

  it('keeps a user line with fallbacks when the order has no identity at all', async () => {
    mockResolveUserContact.mockResolvedValue({});
    const tree = await renderCard({
      ...ORDER,
      userName: undefined,
      userPhone: undefined,
    });

    expect(
      tree.root.findByProps({ children: strings.orders.unknownCustomer }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.noPhoneOnFile }),
    ).toBeDefined();
  });

  it('hides the customer name/phone and skips resolution when showContact is false', async () => {
    const tree = await renderCard(
      {
        ...ORDER,
        userName: 'UMA MAHESWARI GUDE',
        userPhone: '+91 8123674699',
      },
      { showContact: false },
    );

    expect(
      tree.root.findAllByProps({ children: 'UMA MAHESWARI GUDE' }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ children: '+91 8123674699' }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ children: strings.orders.unknownCustomer }),
    ).toHaveLength(0);
    expect(mockResolveUserContact).not.toHaveBeenCalled();
  });
  describe('kitchen Accept / Cancel actions (refund feature flag)', () => {
    it('keeps the single Mark as Delivered action when the flag is off', async () => {
      const tree = await renderCard(ORDER, {
        onMarkDone: jest.fn(),
        showStatusActions: true,
        onAccept: jest.fn(),
        onCancel: jest.fn(),
      });

      expect(
        tree.root.findByProps({ testID: 'mark-done-ORD-2633' }),
      ).toBeDefined();
      expect(() =>
        tree.root.findByProps({ testID: 'accept-order-ORD-2633' }),
      ).toThrow();
      expect(() =>
        tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }),
      ).toThrow();
    });

    it('offers Cancel and Accept instead of Mark as Delivered when the flag is on', async () => {
      mockRefundFeature = true;
      const onAccept = jest.fn();
      const onCancel = jest.fn();
      const tree = await renderCard(ORDER, {
        onMarkDone: jest.fn(),
        showStatusActions: true,
        onAccept,
        onCancel,
      });

      const accept = tree.root.findByProps({
        testID: 'accept-order-ORD-2633',
      });
      const cancel = tree.root.findByProps({
        testID: 'cancel-order-ORD-2633',
      });
      expect(accept.props.accessibilityLabel).toBe(
        `${strings.kitchen.accept} ORD-2633`,
      );
      expect(cancel.props.accessibilityLabel).toBe(
        `${strings.kitchen.cancel} ORD-2633`,
      );
      expect(() =>
        tree.root.findByProps({ testID: 'mark-done-ORD-2633' }),
      ).toThrow();

      act(() => {
        accept.props.onPress();
        cancel.props.onPress();
      });
      expect(onAccept).toHaveBeenCalledTimes(1);
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('keeps Cancel enabled while Accept is in progress', async () => {
      mockRefundFeature = true;
      const onCancel = jest.fn();
      const tree = await renderCard(ORDER, {
        showStatusActions: true,
        onAccept: jest.fn(),
        onCancel,
        accepting: true,
      });
      const cancel = tree.root.findByProps({
        testID: 'cancel-order-ORD-2633',
      });

      expect(cancel.props.disabled).toBeFalsy();
      expect(cancel.props.accessibilityState.disabled).toBeFalsy();

      act(() => {
        cancel.props.onPress();
      });

      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('offers only Mark as Delivered on an Accepted order and hides Cancel', async () => {
      mockRefundFeature = true;
      const tree = await renderCard(
        { ...ORDER, status: 'Accepted' },
        {
          onMarkDone: jest.fn(),
          showStatusActions: true,
          onAccept: jest.fn(),
          onCancel: jest.fn(),
        },
      );

      expect(
        tree.root.findByProps({ testID: 'mark-done-ORD-2633' }),
      ).toBeDefined();
      expect(() =>
        tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }),
      ).toThrow();
      expect(() =>
        tree.root.findByProps({ testID: 'accept-order-ORD-2633' }),
      ).toThrow();
    });

    it('shows the Preparing badge on an Accepted order', async () => {
      const tree = await renderCard({ ...ORDER, status: 'Accepted' });

      expect(
        tree.root.findByProps({ children: strings.orders.accepted }),
      ).toBeDefined();
    });

    it('shows a Cancelled badge and no actions on a Cancelled order', async () => {
      mockRefundFeature = true;
      const tree = await renderCard(
        { ...ORDER, status: 'Cancelled' },
        {
          onMarkDone: jest.fn(),
          showStatusActions: true,
          onAccept: jest.fn(),
          onCancel: jest.fn(),
        },
      );

      expect(
        tree.root.findByProps({ children: strings.orders.cancelled }),
      ).toBeDefined();
      for (const testID of [
        'mark-done-ORD-2633',
        'accept-order-ORD-2633',
        'cancel-order-ORD-2633',
      ]) {
        expect(() => tree.root.findByProps({ testID })).toThrow();
      }
    });

    it('keeps the customer default: no Accept or Cancel, and the badge wins the header slot', async () => {
      mockRefundFeature = true;
      const tree = await renderCard(ORDER, {
        onMarkDone: jest.fn(),
        onAccept: jest.fn(),
        onCancel: jest.fn(),
      });

      expect(() =>
        tree.root.findByProps({ testID: 'accept-order-ORD-2633' }),
      ).toThrow();
      expect(() =>
        tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }),
      ).toThrow();
      expect(() =>
        tree.root.findByProps({ testID: 'mark-done-ORD-2633' }),
      ).toThrow();
      expect(
        tree.root.findByProps({ testID: 'order-status-badge' }),
      ).toBeDefined();
    });

    it('keeps Cancel enabled while Accept is in flight', async () => {
      mockRefundFeature = true;
      const tree = await renderCard(ORDER, {
        onMarkDone: jest.fn(),
        showStatusActions: true,
        onAccept: jest.fn(),
        onCancel: jest.fn(),
        accepting: true,
      });

      expect(
        tree.root.findByProps({ testID: 'accept-order-ORD-2633' }).props
          .disabled,
      ).toBe(true);
      expect(
        tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }).props
          .disabled,
      ).toBeFalsy();
      expect(
        tree.root.findByProps({ children: strings.kitchen.accepting }),
      ).toBeDefined();
    });
  });
  describe('chef actions live in the header badge slot', () => {
    it('renders the actions inside the header row and drops the status badge', async () => {
      mockRefundFeature = true;
      const tree = await renderCard(ORDER, {
        onMarkDone: jest.fn(),
        showStatusActions: true,
        onAccept: jest.fn(),
        onCancel: jest.fn(),
      });

      expect(() =>
        tree.root.findByProps({ testID: 'order-status-badge' }),
      ).toThrow();

      const header = tree.root.findByProps({ testID: 'order-header' });
      const accept = tree.root.findByProps({
        testID: 'accept-order-ORD-2633',
      });
      const cancel = tree.root.findByProps({
        testID: 'cancel-order-ORD-2633',
      });
      expect(
        header.findByProps({ testID: 'accept-order-ORD-2633' }),
      ).toBeDefined();
      expect(
        header.findByProps({ testID: 'cancel-order-ORD-2633' }),
      ).toBeDefined();
      expect(accept.parent).toBe(cancel.parent);

      expect(header.findByProps({ children: 'ORD-2633' })).toBeDefined();
    });

    it('keeps the badge for a Cancelled order because it has no actions', async () => {
      mockRefundFeature = true;
      const tree = await renderCard(
        { ...ORDER, status: 'Cancelled' },
        {
          onMarkDone: jest.fn(),
          showStatusActions: true,
          onAccept: jest.fn(),
          onCancel: jest.fn(),
        },
      );

      expect(
        tree.root.findByProps({ testID: 'order-status-badge' }),
      ).toBeDefined();
      for (const testID of [
        'accept-order-ORD-2633',
        'cancel-order-ORD-2633',
        'mark-done-ORD-2633',
      ]) {
        expect(() => tree.root.findByProps({ testID })).toThrow();
      }
    });

    it('gives the actions the same pill geometry as the badge', async () => {
      mockRefundFeature = true;
      const withFlag = await renderCard(ORDER, {
        onMarkDone: jest.fn(),
        showStatusActions: true,
        onAccept: jest.fn(),
        onCancel: jest.fn(),
      });

      const flattenPressable = (
        tree: renderer.ReactTestRenderer,
        testID: string,
      ): Record<string, unknown> => {
        const node = tree.root.findAllByProps({ testID }, { deep: false })[0];
        const style = node?.props.style;
        if (!style) {
          throw new Error(`no styled node for ${testID}`);
        }
        return StyleSheet.flatten(
          typeof style === 'function' ? style({ pressed: false }) : style,
        ) as Record<string, unknown>;
      };

      const acceptStyle = flattenPressable(withFlag, 'accept-order-ORD-2633');
      const acceptLabel = StyleSheet.flatten(
        withFlag.root.findByProps({ children: strings.kitchen.accept }).props
          .style,
      );

      const plain = await renderCard(ORDER);
      const badgeStyle = flattenPressable(plain, 'order-status-badge');
      const badgeLabel = StyleSheet.flatten(
        plain.root.findByProps({ children: strings.orders.confirmed }).props
          .style,
      );

      expect(acceptStyle.borderRadius).toBe(badgeStyle.borderRadius);
      expect(acceptStyle.paddingHorizontal).toBe(badgeStyle.paddingHorizontal);
      expect(acceptLabel.fontSize).toBe(badgeLabel.fontSize);
      expect(acceptStyle.minHeight).toBeLessThanOrEqual(40);
    });

    it('extends the tap target with hitSlop without changing the visual size', async () => {
      mockRefundFeature = true;
      const tree = await renderCard(ORDER, {
        onMarkDone: jest.fn(),
        showStatusActions: true,
        onAccept: jest.fn(),
        onCancel: jest.fn(),
      });

      const node = tree.root.findAllByProps(
        { testID: 'accept-order-ORD-2633' },
        { deep: false },
      )[0];
      const hitSlop = node?.props.hitSlop;
      expect(hitSlop).toBeDefined();

      const style = StyleSheet.flatten(
        typeof node?.props.style === 'function'
          ? node.props.style({ pressed: false })
          : node?.props.style,
      );
      expect(
        style.minHeight + hitSlop.top + hitSlop.bottom,
      ).toBeGreaterThanOrEqual(44);
    });

    it('still shows the badge-only card on the customer side', async () => {
      const tree = await renderCard(ORDER);

      expect(
        tree.root.findByProps({ testID: 'order-status-badge' }),
      ).toBeDefined();
      expect(
        tree.root.findByProps({ children: strings.orders.confirmed }),
      ).toBeDefined();
    });
  });
});

describe('OrderCard cooking requests', () => {
  const ORDER_WITH_REQUEST: OrderSummary = {
    ...ORDER,
    cookingRequest: 'less spicy, no onions',
  };

  function requestBlock(tree: renderer.ReactTestRenderer, testID?: string) {
    return tree.root.findByProps({ testID: testID ?? 'cooking-request' });
  }

  it('shows the instructions below the items on the chef card', async () => {
    const tree = await renderCard(ORDER_WITH_REQUEST);

    expect(
      requestBlock(tree).findByProps({ children: 'less spicy, no onions' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: '2× Aloo Paratha' }),
    ).toBeDefined();
  });

  it('omits the no-refund disclaimer on the order card', async () => {
    const tree = await renderCard(ORDER_WITH_REQUEST);

    expect(occurrencesOf(tree, strings.orders.customizeOrderDisclaimer)).toBe(
      0,
    );
  });

  it('omits the no-refund disclaimer on the customer card', async () => {
    const tree = await renderCard(ORDER_WITH_REQUEST, { showContact: false });

    expect(occurrencesOf(tree, strings.orders.customizeOrderDisclaimer)).toBe(
      0,
    );
  });

  it('shows the instructions below the items on the customer card', async () => {
    const tree = await renderCard(ORDER_WITH_REQUEST, { showContact: false });

    expect(
      requestBlock(tree).findByProps({ children: 'less spicy, no onions' }),
    ).toBeDefined();
    expect(occurrencesOf(tree, strings.orders.cookingRequestLabel)).toBe(0);
  });

  it('shows the labeled instructions panel above the customer cancel button', async () => {
    const tree = await renderCard(ORDER_WITH_REQUEST, {
      showContact: false,
      footerButton: {
        label: strings.orders.cancelOrderAction,
        accessibilityLabel: `Cancel order ${ORDER.orderId}`,
        testID: 'cancel-order-action',
        tone: 'cancel',
        onPress: jest.fn(),
      },
    });

    const request = requestBlock(tree);
    expect(
      request.findByProps({ children: strings.orders.cookingInstructions }),
    ).toBeDefined();
    expect(
      request.findByProps({ children: 'less spicy, no onions' }),
    ).toBeDefined();
  });

  it('shows no request block when the order carries none (FR-010)', async () => {
    const tree = await renderCard(ORDER, { showContact: false });

    expect(() => requestBlock(tree)).toThrow();
  });

  it('treats a whitespace-only request as no request', async () => {
    const tree = await renderCard({
      ...ORDER,
      cookingRequest: '   ',
    });

    expect(() => requestBlock(tree)).toThrow();
  });

  it('keeps the legacy request-free order shape unchanged', async () => {
    const tree = await renderCard(ORDER);

    expect(occurrencesOf(tree, strings.orders.cookingRequestLabel)).toBe(0);
    expect(
      tree.root.findByProps({ children: '2× Aloo Paratha' }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: '1× Lassi' })).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.totalLabel }),
    ).toBeDefined();
  });
});
