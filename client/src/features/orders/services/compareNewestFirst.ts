export function compareNewestFirst(
  a: { createdAt: string; orderId: string },
  b: { createdAt: string; orderId: string },
): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? 1 : -1;
  }
  return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
}
