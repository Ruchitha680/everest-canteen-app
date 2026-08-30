import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Static regression guard for the shipped Firestore rules (spec 007 +
 * PR #18 review): the web client live-follows BOTH `menuItems` and
 * `config/serviceStatus` via onSnapshot (menuRealtime.ts), so a rules
 * deploy must never remove either read channel. Emulator-based rules
 * tests can replace this once they land.
 */
const RULES = readFileSync(
  path.join(__dirname, '..', '..', 'firestore.rules'),
  'utf8',
);

describe('firestore.rules', () => {
  it('keeps shared menu items readable by clients', () => {
    expect(RULES).toMatch(
      /match \/menuItems\/\{itemId\} \{[\s\S]*?allow get, list: if true;/,
    );
  });

  it('keeps the canteen status document followable by clients', () => {
    expect(RULES).toMatch(
      /match \/config\/serviceStatus \{[\s\S]*?allow get: if true;/,
    );
  });

  it('still denies every client-side write on menuItems', () => {
    expect(RULES).toMatch(
      /match \/menuItems\/\{itemId\} \{[\s\S]*?allow create, update, delete: if false;/,
    );
  });

  it('keeps the catch-all deny for everything else', () => {
    const catchAll = RULES.match(/match \/\{document=\*\*\} \{([\s\S]*?)\}/);
    expect(catchAll).not.toBeNull();
    expect(catchAll?.[1]).toContain('allow read, write: if false;');
  });
});
