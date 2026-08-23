import { addItemToCart } from './cartApi';

describe('cartApi.addItemToCart', () => {
  it('applies the change locally without touching the network', async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(addItemToCart('snacks-samosa')).resolves.toEqual({
      ok: true,
      synced: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
