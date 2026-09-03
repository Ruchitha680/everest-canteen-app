#!/usr/bin/env node
// Generates server/.env — the runtime environment-variable file the Firebase
// CLI uploads to Cloud Functions on `firebase deploy --only functions`.
//
// Must be run under `infisical run` so secrets are available on process.env.
// Only server-relevant variables are copied (see WHITELIST); FIREBASE_SERVICE_ACCOUNT
// and client EXPO_PUBLIC_* web-build vars are deliberately excluded because Cloud
// Functions authenticate via Application Default Credentials and the client inlines
// its own vars at build time. Sensitive values never touch git: server/.env is
// gitignored.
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
  'RAZORPAY_WEBHOOK_SECRET',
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