import { apiPatch, apiPost } from '../../../services/api/apiClient';
import { acceptOrder, cancelOrder, markOrderDone } from './kitchenApi';

jest.mock('../../../services/api/apiClient', () => ({
  apiGet: jest.fn(),
  apiPatch: jest.fn(),
  apiPost: jest.fn(),
}));

const mockPatch = jest.mocked(apiPatch);
const mockPost = jest.mocked(apiPost);

beforeEach(() => {
  mockPatch.mockReset();
  mockPost.mockReset();
  mockPatch.mockResolvedValue({
    order: { orderId: 'ORD-2633', status: 'Done' },
  });
  mockPost.mockResolvedValue({
    order: { orderId: 'ORD-2633', status: 'Cancelled' },
  });
});

describe('kitchen order status transitions', () => {
  it('marks an order Done', () => {
    markOrderDone('token-1', 'ORD-2633');

    expect(mockPatch).toHaveBeenCalledWith(
      '/api/v1/orders/ORD-2633/status',
      { status: 'Done' },
      { authToken: 'token-1' },
    );
  });

  it('accepts an order by transitioning it to Accepted', () => {
    acceptOrder('token-1', 'ORD-2633');

    expect(mockPatch).toHaveBeenCalledWith(
      '/api/v1/orders/ORD-2633/status',
      { status: 'Accepted' },
      { authToken: 'token-1' },
    );
  });

  it('cancels an order through the refund cancellation endpoint', () => {
    cancelOrder('token-1', 'ORD-2633');

    expect(mockPost).toHaveBeenCalledWith(
      '/api/v1/orders/ORD-2633/cancel',
      undefined,
      { authToken: 'token-1' },
    );
    expect(mockPatch).not.toHaveBeenCalled();
  });
});
