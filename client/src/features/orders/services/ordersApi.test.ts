import { apiGet, apiPatch } from '../../../services/api/apiClient';

jest.mock('../../../services/api/apiClient', () => ({
  apiGet: jest.fn(),
  apiPatch: jest.fn(),
}));

import { cancelOwnOrder, listOrders } from './ordersApi';

const mockApiGet = jest.mocked(apiGet);
const mockApiPatch = jest.mocked(apiPatch);

describe('ordersApi', () => {
  beforeEach(() => {
    mockApiGet.mockReset();
    mockApiPatch.mockReset();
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

  it('cancels the order by patching the status to Cancelled', async () => {
    const response = {
      order: {
        orderId: 'ORD-2633',
        uid: 'user-1',
        status: 'Cancelled' as const,
        createdAt: '2026-08-24T03:00:00.000Z',
        items: [],
        amountPaise: 2000,
        currency: 'INR' as const,
      },
    };
    mockApiPatch.mockResolvedValue(response);

    const result = await cancelOwnOrder('token-1', 'ORD-2633');

    expect(mockApiPatch).toHaveBeenCalledWith(
      '/api/v1/orders/ORD-2633/status',
      { status: 'Cancelled' },
      { authToken: 'token-1' },
    );
    expect(result).toStrictEqual(response);
  });
});
