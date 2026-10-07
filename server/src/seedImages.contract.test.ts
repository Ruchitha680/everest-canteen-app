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

const BUCKET_NAME = 'everest-canteen-71e5a.firebasestorage.app';

const STORAGE_URL_PATTERN =
  /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/([^/]+)\/o\/(.+)\?alt=media$/;

function menuDataSource(): string {
  return readFileSync(MENU_DATA_PATH, 'utf8');
}

function seedItemIds(): string[] {
  return (
    JSON.parse(readFileSync(SEED_JSON_PATH, 'utf8')) as { id: string }[]
  ).map((item) => item.id);
}

describe('client seed data', () => {
  it('hardcodes no image urls', () => {
    const source = menuDataSource();

    expect(source).not.toContain('FOOD_IMAGES');
    expect(source).not.toContain('firebasestorage.googleapis.com');
    expect(source).not.toMatch(/https?:\/\//);
    expect(source).not.toMatch(/\/images\//);
  });

  it('seeds items without an image so the collection stays the source', () => {
    const source = menuDataSource();

    expect(source).toMatch(/imageUrl:\s*null/);
    expect(source).not.toMatch(/imageUrl:\s*['"]/);
  });
});

describe('server seed image urls', () => {
  it('derives a Cloud Storage public url for every seed item', () => {
    const ids = seedItemIds();

    expect(ids).toHaveLength(59);
    const buckets = new Set<string>();
    for (const id of ids) {
      const url = publicUrlFor(
        BUCKET_NAME,
        storageObjectPathFor(id, 'image/jpeg'),
      );
      const match = url.match(STORAGE_URL_PATTERN);
      expect(match).not.toBeNull();
      buckets.add(match![1]!);
      expect(decodeURIComponent(match![2]!)).toBe(`menu-items/${id}.jpg`);
    }

    expect(buckets.size).toBe(1);
  });
});

describe('bundled seed image directories', () => {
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
