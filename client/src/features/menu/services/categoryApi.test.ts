import {
  fetchRemoteCategories,
  pushCategoryDelete,
  pushNewCategory,
} from './categoryApi';
import type { MenuCategory } from '../types';

const CATEGORY: MenuCategory = {
  id: 'custom-123',
  label: 'Desserts',
  emoji: '🍩',
  isDefault: false,
};

function fetchMock(response: { ok: boolean; json?: () => Promise<unknown> }) {
  return jest.fn().mockResolvedValue({
    ok: response.ok,
    json: response.json ?? (async () => ({})),
  });
}

function lastFetchCall() {
  const [url, init] = (global.fetch as jest.Mock).mock.calls[0] ?? [];
  return { url, init };
}

describe('categoryApi', () => {
  const ORIGINAL_SYNC = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
  const ORIGINAL_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

  afterEach(() => {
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
    jest.restoreAllMocks();
  });

  describe('when remote sync is off', () => {
    beforeEach(() => {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
      global.fetch = jest.fn();
    });

    it('never touches the network', async () => {
      expect(await pushNewCategory(CATEGORY)).toBe(false);
      expect(await pushCategoryDelete('custom-123')).toBe(false);
      expect(await fetchRemoteCategories()).toBeNull();

      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('when remote sync is on', () => {
    beforeEach(() => {
      process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
      delete process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN;
    });

    it('creates a new category using its client id', async () => {
      global.fetch = fetchMock({ ok: true });

      expect(await pushNewCategory(CATEGORY)).toBe(true);

      const { url, init } = lastFetchCall();
      expect(url).toContain('/api/v1/menu/categories');
      expect(init.method).toBe('POST');
      const body = JSON.parse(init.body);
      expect(body.id).toBe('custom-123');
      expect(body.label).toBe('Desserts');
      expect(body.emoji).toBe('🍩');
    });

    it('deletes by the exact stored id', async () => {
      global.fetch = fetchMock({ ok: true });

      expect(await pushCategoryDelete('custom-123')).toBe(true);

      const { url, init } = lastFetchCall();
      expect(url).toContain('/api/v1/menu/categories/custom-123');
      expect(init.method).toBe('DELETE');
    });

    it('reports failure for a non-ok create response', async () => {
      global.fetch = fetchMock({ ok: false });

      expect(await pushNewCategory(CATEGORY)).toBe(false);
    });

    it('returns null for malformed category lists', async () => {
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ categories: [{ label: 'no id' }] }),
      });

      const result = await fetchRemoteCategories();
      expect(result).toEqual([]);
    });

    it('returns null for a non-ok category fetch', async () => {
      global.fetch = fetchMock({ ok: false });
      await expect(fetchRemoteCategories()).resolves.toBeNull();
    });

    it('returns null for a malformed category payload', async () => {
      global.fetch = fetchMock({
        ok: true,
        json: async () => ({ nope: true }),
      });
      await expect(fetchRemoteCategories()).resolves.toBeNull();
    });

    it('returns null when the category fetch rejects', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('down'));
      await expect(fetchRemoteCategories()).resolves.toBeNull();
    });

    it('treats a network failure as a failed category push', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('down'));

      await expect(pushNewCategory(CATEGORY)).resolves.toBe(false);
      await expect(pushCategoryDelete('custom-123')).resolves.toBe(false);
    });
  });
});
