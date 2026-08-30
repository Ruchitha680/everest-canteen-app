import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guards the project-wide rule that every Firestore read/write goes to the
 * named `canteen` database (getCanteenFirestore / explicit database id) —
 * never `(default)`. A bare `getFirestore()` call silently targets
 * `(default)` and splits the data in two.
 */

const REPO_ROOT = process.cwd();
const ROOTS = [
  join(REPO_ROOT, 'server/src'),
  join(REPO_ROOT, 'server/scripts'),
];
const SKIP = ['node_modules', 'dist', '.test.'];

function tsFiles(dir: string): string[] {
  const entries = readdirSync(dir);
  return entries.flatMap((entry) => {
    if (SKIP.some((token) => entry.includes(token))) {
      return [];
    }
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      return tsFiles(full);
    }
    return /\.(ts|tsx|mjs|js)$/.test(entry) ? [full] : [];
  });
}

describe('firestore database guard', () => {
  it('never calls getFirestore() against the (default) database', () => {
    const offenders: string[] = [];
    for (const root of ROOTS) {
      for (const file of tsFiles(root)) {
        const source = readFileSync(file, 'utf8');
        // Bare call with no app/db arguments targets (default).
        const bare = /(?<![\w.])getFirestore\(\s*\)/g;
        if (bare.test(source)) {
          offenders.push(file.replace(`${process.cwd()}/`, ''));
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('pins the shared database id to canteen', () => {
    const config = readFileSync(
      join(REPO_ROOT, 'server/src/config/firebase.ts'),
      'utf8',
    );
    expect(config).toMatch(/FIRESTORE_DATABASE_ID\s*\?\?\s*'canteen'/);
  });
});
