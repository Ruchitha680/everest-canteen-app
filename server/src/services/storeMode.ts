/**
 * Store selection shared by every persisted domain (menu items, canteen
 * status): Firestore when configured, a process-local in-memory store for
 * plain dev runs without Firebase credentials.
 */

import { logger } from '../utils/logger';

export type StoreMode = 'firestore' | 'inmemory';

export function resolveStoreMode(): StoreMode {
  const override = process.env.MENU_STORE?.trim().toLowerCase();
  if (override === 'inmemory') {
    return 'inmemory';
  }
  if (override === 'firestore') {
    return 'firestore';
  }
  const hasFirebaseEnv =
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT?.trim()) ||
    Boolean(process.env.FIREBASE_PROJECT_ID?.trim()) ||
    Boolean(process.env.GOOGLE_CLOUD_PROJECT?.trim()) ||
    Boolean(process.env.GCLOUD_PROJECT?.trim());
  if (hasFirebaseEnv) {
    return 'firestore';
  }
  return 'inmemory';
}

/**
 * True when the store fell back to in-memory without an explicit opt-in
 * (no MENU_STORE and no Firebase credentials). In that state mutations are
 * refused so a misconfigured server can never silently swallow writes.
 */
export function isImplicitInMemory(): boolean {
  return (
    resolveStoreMode() === 'inmemory' &&
    process.env.MENU_STORE?.trim().toLowerCase() !== 'inmemory'
  );
}

const warnedScopes = new Set<string>();

/** Warns once per scope that in-memory data dies with the process. */
export function warnInMemoryOnce(scope: string): void {
  if (warnedScopes.has(scope)) {
    return;
  }
  warnedScopes.add(scope);
}

/**
 * Warns on every write so an explicit MENU_STORE=inmemory deployment never
 * looks healthy while silently discarding chef changes on restart.
 */
export function warnInMemory(scope: string): void {
  logger.warn(
    `[${scope}] MENU_STORE=inmemory — this write is NOT durable and dies ` +
      'with the process. Set MENU_STORE=firestore to persist to Firestore.',
  );
}

/** Test-only: lets suites assert the warning again after a reset. */
export function resetInMemoryWarningsForTests(): void {
  warnedScopes.clear();
}
