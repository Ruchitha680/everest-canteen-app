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

export function isImplicitInMemory(): boolean {
  return (
    resolveStoreMode() === 'inmemory' &&
    process.env.MENU_STORE?.trim().toLowerCase() !== 'inmemory'
  );
}

const warnedScopes = new Set<string>();

export function warnInMemoryOnce(scope: string): void {
  if (warnedScopes.has(scope)) {
    return;
  }
  warnedScopes.add(scope);
}

export function warnInMemory(scope: string): void {
  logger.warn(
    `[${scope}] MENU_STORE=inmemory — this write is NOT durable and dies ` +
      'with the process. Set MENU_STORE=firestore to persist to Firestore.',
  );
}

export function resetInMemoryWarningsForTests(): void {
  warnedScopes.clear();
}
