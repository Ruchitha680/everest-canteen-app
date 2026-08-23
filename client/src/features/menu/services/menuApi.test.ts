import {
  fetchRemoteMenuItems,
  pushMenuItemDelete,
  pushMenuItemPatch,
  pushNewMenuItem,
  remoteSyncEnabled,
  seedRemoteMenuItems,
} from './menuApi';
import type { MenuItem } from '../types';

const ITEM: MenuItem = {
  id: 'custom-1',
  categoryId: 'lunch',
  name: 'Veg Biryani',
  description: 'Aromatic biryani.',
  price: 70,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
};

function fetchMock(response: { ok: boolean; json?: () => Promise<unknown> }) {
  return jest.fn().mockResolvedValue({
    ok: response.ok,
    json: response.json ?? (async () => ({})),
  });
}

describe('menuApi', () => {
  const ORIGINAL_ENV = { ...process.env };

  afterEach(() => {
    process.env = ORIGINAL_ENV;
    jest.restoreAllMocks();
  });

  describe('when remote sync is off', () => {
    beforeEach(() => {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
      global.fetch = jest.fn();
    });

    it('reports disabled and never touches the network', async () => {
      expect(remoteSyncEnabled()).toBe(false);

      await expect(fetchRemoteMenuItems()).resolves.toBeNull();
      await expect(pushNewMenuItem(ITEM)).resolves.toBe(false);
      await expect(pushMenuItemPatch('custom-1', { price: 75 })).resolves.toBe(
        false,
      );
      await expect(pushMenuItemDelete('custom-1')).resolves.toBe(false);
      await expect(seedRemoteMenuItems([ITEM])).resolves.toBeNull();

      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('when remote sync is on', () => {
    beforeEach(() => {
      process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
      delete process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN;
    });

    it('parses a valid items payload', async () => {
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ items: [ITEM] }),
      });

      await expect(fetchRemoteMenuItems()).resolves.toStrictEqual([ITEM]);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://api.test/api/v1/menu/items',
      );
    });

    it('returns null for non-ok or malformed responses', async () => {
      global.fetch = fetchMock({ ok: false });
      await expect(fetchRemoteMenuItems()).resolves.toBeNull();

      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ nope: true }),
      });
      await expect(fetchRemoteMenuItems()).resolves.toBeNull();

      global.fetch = jest.fn().mockRejectedValue(new Error('down'));
      await expect(fetchRemoteMenuItems()).resolves.toBeNull();
    });

    it('posts created items with JSON headers', async () => {
      global.fetch = fetchMock({ ok: true });

      await expect(pushNewMenuItem(ITEM)).resolves.toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://api.test/api/v1/menu/items',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ITEM),
        },
      );
    });

    it('patches with url-encoded ids', async () => {
      global.fetch = fetchMock({ ok: false });

      await expect(
        pushMenuItemPatch('custom/1', { isAvailable: false }),
      ).resolves.toBe(false);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://api.test/api/v1/menu/items/custom%2F1',
        expect.objectContaining({ method: 'PATCH' }),
      );
    });

    it('deletes by id', async () => {
      global.fetch = fetchMock({ ok: true });

      await expect(pushMenuItemDelete('custom-9')).resolves.toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://api.test/api/v1/menu/items/custom-9',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('seeds and parses the summary', async () => {
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ added: 3, skipped: 0 }),
      });

      await expect(seedRemoteMenuItems([ITEM])).resolves.toStrictEqual({
        added: 3,
        skipped: 0,
      });
    });

    it('attaches the temporary write-token header when configured', async () => {
      process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN = 'secret';
      global.fetch = fetchMock({ ok: true });

      await pushNewMenuItem(ITEM);

      expect(global.fetch).toHaveBeenCalledWith(
        'http://api.test/api/v1/menu/items',
        expect.objectContaining({
          headers: expect.objectContaining({ 'x-menu-write-token': 'secret' }),
        }),
      );
    });
  });
});
