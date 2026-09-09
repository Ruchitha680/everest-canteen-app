import type { CheckoutConfirmation } from '../types';
import { apiPost } from '../../../services/api/apiClient';

jest.mock('../../../services/api/apiClient', () => ({
  apiPost: jest.fn(),
}));

import {
  confirmAndCreateOrder,
  createCheckoutSession,
  resolvePaymentStatus,
} from './paymentsApi';

const mockApiPost = jest.mocked(apiPost);

describe('paymentsApi', () => {
  beforeEach(() => {
    mockApiPost.mockReset();
  });

  it('posts the cart items with the auth token to create a session', async () => {
    const session = {
      razorpayOrderId: 'order_1',
      keyId: 'rzp_test_key',
      amountPaise: 2098,
      currency: 'INR' as const,
      displayTotal: '₹20.98',
    };
    mockApiPost.mockResolvedValue(session);

    const result = await createCheckoutSession(
      [{ itemId: 'breakfast-aloo-paratha', quantity: 2 }],
      'token-1',
    );

    expect(mockApiPost).toHaveBeenCalledWith(
      '/api/v1/payments/order',
      { items: [{ itemId: 'breakfast-aloo-paratha', quantity: 2 }] },
      { authToken: 'token-1' },
    );
    expect(result).toStrictEqual(session);
  });

  it('confirms the payment by posting to /orders with the auth token', async () => {
    const created = { order: { orderId: 'ORD-1234' } };
    mockApiPost.mockResolvedValue(created);
    const confirmation: CheckoutConfirmation = {
      razorpayOrderId: 'order_1',
      razorpayPaymentId: 'pay_1',
      razorpaySignature: 'sig',
    };

    const result = await confirmAndCreateOrder(confirmation, 'token-1');

    expect(mockApiPost).toHaveBeenCalledWith('/api/v1/orders', confirmation, {
      authToken: 'token-1',
    });
    expect(result).toStrictEqual(created);
  });

  it('resolves a checkout against the server with the order id, token and fcm token', async () => {
    mockApiPost.mockResolvedValue({ paid: true, orderId: 'order_1' });

    const result = await resolvePaymentStatus(
      'order_1',
      'token-1',
      'fcm-web-1',
    );

    expect(mockApiPost).toHaveBeenCalledWith(
      '/api/v1/payments/resolve',
      { razorpayOrderId: 'order_1', fcmToken: 'fcm-web-1' },
      { authToken: 'token-1' },
    );
    expect(result).toStrictEqual({ paid: true, orderId: 'order_1' });
  });
});
