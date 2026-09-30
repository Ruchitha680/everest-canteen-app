import {
  formatOrderAmount,
  interpolateOrderAmount,
} from './formatOrderAmount';

describe('formatOrderAmount', () => {
  it('renders paise as a two-decimal rupee string', () => {
    expect(formatOrderAmount(2000)).toBe('₹20.00');
    expect(formatOrderAmount(25000)).toBe('₹250.00');
    expect(formatOrderAmount(1)).toBe('₹0.01');
    expect(formatOrderAmount(1999)).toBe('₹19.99');
  });

  it('falls back to zero for missing or invalid amounts', () => {
    expect(formatOrderAmount(undefined)).toBe('₹0.00');
    expect(formatOrderAmount(0)).toBe('₹0.00');
    expect(formatOrderAmount(-500)).toBe('₹0.00');
    expect(formatOrderAmount(Number.NaN)).toBe('₹0.00');
  });
});

describe('interpolateOrderAmount', () => {
  it('substitutes the {amount} token with the formatted amount', () => {
    expect(
      interpolateOrderAmount(
        '{amount} will be refunded to your original payment method.',
        2000,
      ),
    ).toBe('₹20.00 will be refunded to your original payment method.');
  });

  it('leaves a template without the token untouched', () => {
    expect(
      interpolateOrderAmount(
        "This order has no payment record, so it can't be refunded.",
        2000,
      ),
    ).toBe("This order has no payment record, so it can't be refunded.");
  });

  it('falls back to zero rupees rather than leaking a raw amount', () => {
    expect(interpolateOrderAmount('{amount} refunded', undefined)).toBe(
      '₹0.00 refunded',
    );
  });
});
