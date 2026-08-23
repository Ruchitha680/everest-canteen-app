/**
 * Exports the static menu data (single source of truth on the client) into a JSON
 * file the server can seed Firestore from.
 *
 * Run: npm run menu:export-seed
 * Needs Node >= 22.6 (--experimental-strip-types); newer Nodes enable it already.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

import { MENU_ITEMS } from '../client/src/features/menu/data/menuData.ts';

const seed = MENU_ITEMS.map(({ id, name, price, isAvailable }) => ({
  id,
  name,
  price,
  available: isAvailable,
}));

const outDir = new URL('../server/scripts/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const outFile = new URL('menu-items.json', outDir);
writeFileSync(outFile, `${JSON.stringify(seed, null, 2)}\n`);

console.log(
  `Wrote ${seed.length} menu items to server/scripts/menu-items.json`,
);
