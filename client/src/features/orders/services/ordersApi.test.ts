import { apiGet, apiPost } from '../../../services/api/apiClient';

jest.mock('../../../services/api/apiClient', () => ({
  apiGet: jest.fn(),
  apiPost: jest.fn(),
}));

import { cancelOwnOrder, listOrders } from './ordersApi';

const mockApiGet = jest.mocked(apiGet);
const mockApiPost = jest.mocked(apiPost);

describe('ordersApi', () => {
  beforeEach(() => {
    mockApiGet.mockReset();
    mockApiPost.mockReset();
  });

  it('fetches the order history with the auth token', async () => {
    const response = {
      orders: [
        {
          orderId: 'ORD-2633',
          uid: 'user-1',
          status: 'Confirmed' as const,
          createdAt: '2026-08-24T03:00:00.000Z',
          items: [],
          amountPaise: 2000,
          currency: 'INR' as const,
        },
      ],
    };
    mockApiGet.mockResolvedValue(response);

    const result = await listOrders('token-1');

    expect(mockApiGet).toHaveBeenCalledWith('/api/v1/orders', {
      authToken: 'token-1',
    });
    expect(result).toStrictEqual(response);
  });

  it('asks the server for a single view when one is requested', async () => {
    mockApiGet.mockResolvedValue({ orders: [] });

    await listOrders('token-1', 'delivered');

    expect(mockApiGet).toHaveBeenCalledWith('/api/v1/orders?view=delivered', {
      authToken: 'token-1',
    });
  });

  it('cancels the order through the refund cancellation endpoint', async () => {
    const response = {
      order: {
        orderId: 'ORD-2633',
        uid: 'user-1',
        status: 'Cancelled' as const,
        createdAt: '2026-08-24T03:00:00.000Z',
        items: [],
        amountPaise: 2000,
        currency: 'INR' as const,
        refundStatus: 'processed' as const,
        refundAmountPaise: 2000,
      },
    };
    mockApiPost.mockResolvedValue(response);

    const result = await cancelOwnOrder('token-1', 'ORD-2633');

    expect(mockApiPost).toHaveBeenCalledWith(
      '/api/v1/orders/ORD-2633/cancel',
      undefined,
      { authToken: 'token-1' },
    );
    expect(result).toStrictEqual(response);
  });
});
