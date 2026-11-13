#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WHITELIST = [
  'EXPO_PUBLIC_USER_DOMAIN',
  'CORS_ORIGIN',
  'MENU_STORE',
  'MENU_WRITE_TOKEN',
  'MENU_WRITE_ALLOW_OPEN',
  'FIRESTORE_DATABASE_ID',
  'REFUND_FEATURE',
  'REFUND_RETRY_MAX_ATTEMPTS',
  'AUTO_CANCEL_TASK_URL',
  'CLOUD_TASKS_SERVICE_ACCOUNT',
];

const outPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'server',
  '.env',
);

const lines = ['NODE_ENV=production'];
for (const key of WHITELIST) {
  const value = process.env[key]?.trim();
  if (value) {
    lines.push(`${key}=${value}`);
  }
}
writeFileSync(outPath, lines.join('\n') + '\n');
console.log(`Wrote ${lines.length} runtime var(s) to server/.env`);
