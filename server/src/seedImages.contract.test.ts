import { readFileSync } from 'node:fs';
import * as path from 'node:path';

import {
  publicUrlFor,
  storageObjectPathFor,
} from './services/menuImageService';

const REPO_ROOT = path.join(__dirname, '..', '..');
const MENU_DATA_PATH = path.join(
  REPO_ROOT,
  'client/src/features/menu/data/menuData.ts',
);
const SEED_JSON_PATH = path.join(REPO_ROOT, 'server/scripts/menu-items.json');

const STORAGE_URL_PATTERN =
  /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/([^/]+)\/o\/(.+)\?alt=media$/;

/**
 * Spec 017 moved the 59 seed photos out of the repository and into Cloud
 * Storage. `menuData.ts` now carries their public URLs as data, which means the
 * two sides can drift apart silently: the client would keep rendering stale
 * URLs, or the server would compute a path the client never uses. Each side
 * would still pass its own unit tests, so the agreement is asserted here.
 *
 * The client table is read as text rather than imported. The two jest projects
 * are root-scoped to `client/` and `server/`, so a server test cannot resolve a
 * client module, and the client project has no access to the server's URL
 * helpers — which is the whole thing being verified. Reading the source also
 * keeps this honest about what is actually committed rather than what a
 * transpiler produces.
 */
function committedFoodImages(): Map<string, string> {
  const source = readFileSync(MENU_DATA_PATH, 'utf8');
  const block = source.slice(
    source.indexOf('const FOOD_IMAGES'),
    source.indexOf('};', source.indexOf('const FOOD_IMAGES')),
  );
  const entries = [...block.matchAll(/'([\w-]+)':\s*'([^']+)'/g)];

  return new Map(entries.map(([, id, url]) => [id!, url!]));
}

function seedItemIds(): string[] {
  return (
    JSON.parse(readFileSync(SEED_JSON_PATH, 'utf8')) as { id: string }[]
  ).map((item) => item.id);
}

describe('committed seed image URLs', () => {
  it('covers all 59 seed items', () => {
    const images = committedFoodImages();
    const ids = seedItemIds();

    expect(ids).toHaveLength(59);
    expect(images.size).toBe(59);
    expect([...images.keys()].sort()).toEqual([...ids].sort());
  });

  it('stores a Cloud Storage public URL for every seed item', () => {
    for (const [id, url] of committedFoodImages()) {
      expect(STORAGE_URL_PATTERN.test(url)).toBe(true);
      expect(id.length).toBeGreaterThan(0);
    }
  });

  it('keeps no bundled /images/ path, which no longer resolves', () => {
    for (const url of committedFoodImages().values()) {
      expect(url.startsWith('/images/')).toBe(false);
    }
  });

  it('uses one bucket for every item', () => {
    const buckets = new Set(
      [...committedFoodImages().values()].map(
        (url) => url.match(STORAGE_URL_PATTERN)![1],
      ),
    );

    expect(buckets.size).toBe(1);
  });

  it('keeps each object name derived from its own item id', () => {
    for (const [id, url] of committedFoodImages()) {
      const objectPath = decodeURIComponent(
        url.match(STORAGE_URL_PATTERN)![2]!,
      );

      expect(objectPath).toBe(`menu-items/${id}.jpg`);
    }
  });

  it('agrees with the server generator rather than restating it by hand', () => {
    const images = committedFoodImages();

    for (const id of ['breakfast-aloo-paratha', 'lunch-veg-biryani']) {
      const url = images.get(id)!;
      const bucketName = url.match(STORAGE_URL_PATTERN)![1]!;

      expect(
        publicUrlFor(bucketName, storageObjectPathFor(id, 'image/jpeg')),
      ).toBe(url);
    }
  });
});

describe('bundled seed image directories', () => {
  /**
   * The point of the migration. `client/public/images/food/` also had to go:
   * leaving it would keep serving the same photos from the app origin, which is
   * the ambiguity this feature exists to remove.
   */
  it.each(['client/assets/images/food', 'client/public/images/food'])(
    'has no %s directory',
    (dir) => {
      expect(() =>
        readFileSync(path.join(REPO_ROOT, dir, 'breakfast-aloo-paratha.jpg')),
      ).toThrow();
    },
  );

  it('keeps the app chrome assets that share assets/images/', () => {
    for (const file of [
      'icon.png',
      'icon-foreground.png',
      'e-canteen-logo.png',
    ]) {
      expect(() =>
        readFileSync(path.join(REPO_ROOT, 'client/assets/images', file)),
      ).not.toThrow();
    }
  });
});
