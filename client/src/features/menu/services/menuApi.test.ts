import {
  fetchRemoteCanteenStatus,
  fetchRemoteMenuItems,
  pushMenuItemDelete,
  pushMenuItemPatch,
  pushNewMenuItem,
  pushRemoteCanteenStatus,
  remoteSyncEnabled,
  seedRemoteMenuItems,
} from './menuApi';
import type { MenuItem, ServiceStatus } from '../types';

jest.mock('../../../services/firebase/firebase', () => ({
  getAuthenticatedIdToken: jest.fn(),
}));

import { getAuthenticatedIdToken } from '../../../services/firebase/firebase';

const mockGetAuthenticatedIdToken = jest.mocked(getAuthenticatedIdToken);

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

function fetchMock(response: {
  ok: boolean;
  json?: () => Promise<unknown>;
  text?: () => Promise<string>;
}) {
  return jest.fn().mockResolvedValue({
    ok: response.ok,
    json: response.json ?? (async () => ({})),
    text: response.text ?? (async () => ''),
  });
}

describe('menuApi', () => {
  const ORIGINAL_SYNC = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
  const ORIGINAL_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;
  const ORIGINAL_WRITE_TOKEN = process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN;

  function restoreEnv() {
    if (ORIGINAL_SYNC === undefined) {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
    } else {
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = ORIGINAL_SYNC;
    }
    if (ORIGINAL_BASE_URL === undefined) {
      delete process.env.EXPO_PUBLIC_API_BASE_URL;
    } else {
      process.env.EXPO_PUBLIC_API_BASE_URL = ORIGINAL_BASE_URL;
    }
    if (ORIGINAL_WRITE_TOKEN === undefined) {
      delete process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN;
    } else {
      process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN = ORIGINAL_WRITE_TOKEN;
    }
  }

  afterEach(() => {
    restoreEnv();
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

    it('returns the parsed items and filters malformed entries', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue('id-token-1');
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({
          items: [ITEM, { name: 'No id entry' }],
        }),
      });

      await expect(fetchRemoteMenuItems()).resolves.toEqual([ITEM]);
    });

    it('pushes a new item with write headers and the id token', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue('id-token-1');
      global.fetch = fetchMock({ ok: true });

      await expect(pushNewMenuItem(ITEM)).resolves.toBe(true);

      const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [
        string,
        { method: string; headers: Record<string, string> },
      ];
      expect(url).toContain('/api/v1/menu/items');
      expect(init.method).toBe('POST');
      expect(init.headers['x-menu-write-token']).toBeUndefined();
      expect(init.headers.Authorization).toBe('Bearer id-token-1');
    });

    it('falls back to the menu write token when no id token is available', async () => {
      process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN = 'menu-write-secret';
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = fetchMock({ ok: true });

      await expect(pushMenuItemPatch('custom-1', { price: 75 })).resolves.toBe(
        true,
      );

      const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [
        string,
        { method: string; headers: Record<string, string> },
      ];
      expect(url).toContain('/api/v1/menu/items/custom-1');
      expect(init.method).toBe('PATCH');
      expect(init.headers['x-menu-write-token']).toBe('menu-write-secret');
      expect(init.headers.Authorization).toBeUndefined();
    });

    it('treats an id-token lookup failure as non-fatal', async () => {
      mockGetAuthenticatedIdToken.mockRejectedValue(new Error('auth down'));
      global.fetch = fetchMock({ ok: true });

      await expect(pushMenuItemDelete('custom-1')).resolves.toBe(true);
    });

    it('returns false and warns when a mutation is rejected', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = fetchMock({ ok: false });
      const consoleWarn = jest
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);

      await expect(pushMenuItemDelete('custom-1')).resolves.toBe(false);
      expect(consoleWarn).toHaveBeenCalledWith(
        expect.stringContaining('Menu API DELETE'),
      );
      consoleWarn.mockRestore();
    });

    it('includes the response body in the warning when present', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        json: async () => ({}),
        text: async () => 'menu limit reached',
      });
      const consoleWarn = jest
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);

      await expect(pushNewMenuItem(ITEM)).resolves.toBe(false);
      expect(consoleWarn).toHaveBeenCalledWith(
        expect.stringContaining('menu limit reached'),
      );
      consoleWarn.mockRestore();
    });

    it('treats a text-body failure on a mutation as non-fatal', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        json: async () => ({}),
        text: async () => {
          throw new Error('body read failed');
        },
      });
      const consoleWarn = jest
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);

      await expect(pushMenuItemDelete('custom-1')).resolves.toBe(false);
      expect(consoleWarn).toHaveBeenCalled();
      consoleWarn.mockRestore();
    });

    it('returns false when a mutation hits a network error', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
      const consoleWarn = jest
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);

      await expect(pushNewMenuItem(ITEM)).resolves.toBe(false);
      expect(consoleWarn).toHaveBeenCalled();
      consoleWarn.mockRestore();
    });

    it('seeds menu items and reports the added/skipped counts', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ added: 1, skipped: 2 }),
      });

      await expect(seedRemoteMenuItems([ITEM])).resolves.toEqual({
        added: 1,
        skipped: 2,
      });
    });

    it('returns null when the seed response is unusable', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ added: 'x' }),
      });
      await expect(seedRemoteMenuItems([ITEM])).resolves.toBeNull();

      global.fetch = fetchMock({ ok: false });
      await expect(seedRemoteMenuItems([ITEM])).resolves.toBeNull();

      global.fetch = jest.fn().mockRejectedValue(new Error('down'));
      await expect(seedRemoteMenuItems([ITEM])).resolves.toBeNull();
    });

    it('fetches the remote canteen status', async () => {
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ status: 'open' }),
      });
      await expect(fetchRemoteCanteenStatus()).resolves.toBe('open');

      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ status: 'paused' }),
      });
      await expect(fetchRemoteCanteenStatus()).resolves.toBe('paused');

      global.fetch = fetchMock({ ok: false });
      await expect(fetchRemoteCanteenStatus()).resolves.toBeNull();

      global.fetch = jest.fn().mockRejectedValue(new Error('down'));
      await expect(fetchRemoteCanteenStatus()).resolves.toBeNull();
    });

    it('pushes the remote canteen status', async () => {
      mockGetAuthenticatedIdToken.mockResolvedValue(null);
      global.fetch = fetchMock({ ok: true });

      await expect(
        pushRemoteCanteenStatus('open' as ServiceStatus),
      ).resolves.toBe(true);
      const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [
        string,
        { method: string; body: string },
      ];
      expect(url).toContain('/api/v1/canteen/status');
      expect(init.method).toBe('PUT');
      expect(JSON.parse(init.body)).toEqual({ status: 'open' });

      global.fetch = fetchMock({ ok: false });
      await expect(
        pushRemoteCanteenStatus('paused' as ServiceStatus),
      ).resolves.toBe(false);
    });

    it('returns false when remote sync is off for status helpers', async () => {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
      await expect(fetchRemoteCanteenStatus()).resolves.toBeNull();
      await expect(
        pushRemoteCanteenStatus('open' as ServiceStatus),
      ).resolves.toBe(false);
    });
  });
});
