export const MAX_VISIBLE_ORDERS_COUNT = 99;

export function formatOrdersCount(count: number): string {
  return count > MAX_VISIBLE_ORDERS_COUNT
    ? `${MAX_VISIBLE_ORDERS_COUNT}+`
    : String(count);
}
