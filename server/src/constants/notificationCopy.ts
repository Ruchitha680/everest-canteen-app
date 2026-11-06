/** Customer-facing push copy. Ticket resolution mirrors client strings.json tickets.resolveSuccess. */
export const notificationCopy = {
  orderRequested: {
    title: 'Order requested',
    body: (orderId: string, items: string) =>
      `${orderId} · ${items}. Waiting for the kitchen to accept.`,
  },
  orderAccepted: {
    title: 'Order accepted',
    body: (orderId: string, items: string) =>
      `${orderId} · ${items}. The kitchen is preparing it.`,
  },
  ticketResolved: {
    title: 'Ticket marked as resolved',
    body: (ticketTitle: string) =>
      `“${ticketTitle}” was resolved by the canteen team.`,
  },
  orderDelivered: {
    title: 'Order delivered',
    body: (orderId: string, items: string) =>
      `${orderId} · ${items}. Enjoy your meal!`,
  },
  orderCancelled: {
    title: 'Order cancelled',
    body: (orderId: string, refund: string) =>
      `${orderId} · ${refund} will be refunded in 5–10 working days.`,
  },
  orderAutoCancelled: {
    title: 'Order cancelled',
    body: (orderId: string, refund: string) =>
      `${orderId} · Apologies, the chef didn’t accept your order in time, so it was cancelled. ${refund} will be refunded in 5–10 working days.`,
  },
} as const;
