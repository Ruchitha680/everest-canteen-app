import { apiGet } from '../../../services/api/apiClient';

jest.mock('../../../services/api/apiClient', () => ({
  apiGet: jest.fn(),
}));

import { listOrders } from './ordersApi';

const mockApiGet = jest.mocked(apiGet);

describe('ordersApi', () => {
  beforeEach(() => {
    mockApiGet.mockReset();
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
});
