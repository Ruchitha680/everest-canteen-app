#!/usr/bin/env node

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const BATCH_SIZE = 400;
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';
const APPLY = process.argv.includes('--apply');
const COUNTRY_CODE = '91';
const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
const NATIONAL_MOBILE_LENGTH = 10;
const LEGACY_PREFIXED_LENGTH = NATIONAL_MOBILE_LENGTH + 1;

const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_PENDING = 2;
const EXIT_UNRECOGNIZED = 3;

function canonicalize(phone) {
  const trimmed = String(phone).trim();
  if (trimmed.length === 0) {
    return null;
  }

  const digits = trimmed.replace(/\D/g, '');

  if (trimmed.startsWith(`+${COUNTRY_CODE}`)) {
    const national = digits.slice(COUNTRY_CODE.length);
    return INDIAN_MOBILE_PATTERN.test(national)
      ? `+${COUNTRY_CODE}${national}`
      : null;
  }

  if (trimmed.startsWith('+')) {
    if (trimmed.startsWith('+1') && digits.length === LEGACY_PREFIXED_LENGTH) {
      const legacy = digits.slice(1);
      if (INDIAN_MOBILE_PATTERN.test(legacy)) {
        return `+${COUNTRY_CODE}${legacy}`;
      }
    }
    return null;
  }

  return INDIAN_MOBILE_PATTERN.test(digits)
    ? `+${COUNTRY_CODE}${digits}`
    : null;
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT is not set. Run `npm run phone:backfill:dev` ' +
        '(Infisical dev env) or export the service-account JSON first.',
    );
  }

  const serviceAccount = JSON.parse(raw);

  if (getApps().length === 0) {
    initializeApp({
      credential: cert({
        projectId: serviceAccount.project_id,
        clientEmail: serviceAccount.client_email,
        privateKey: (serviceAccount.private_key ?? '').replace(/\\n/g, '\n'),
      }),
    });
  }

  const db = getFirestore(undefined, FIRESTORE_DATABASE_ID);
  const users = db.collection('users');

  let batch = db.batch();

  let changed = 0;
  let unrecognized = 0;
  let queued = 0;
  let cursor = null;

  for (;;) {
    let query = users.limit(BATCH_SIZE);
    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snapshot = await query.get();
    if (snapshot.empty) {
      break;
    }

    cursor = snapshot.docs[snapshot.docs.length - 1];

    for (const doc of snapshot.docs) {
      const current = doc.get('phoneNumber');
      if (typeof current !== 'string' || current.trim().length === 0) {
        continue;
      }

      const next = canonicalize(current);
      if (next === null) {
        unrecognized += 1;
        continue;
      }

      if (next === current) {
        continue;
      }

      changed += 1;
      if (!APPLY) {
        continue;
      }

      batch.update(doc.ref, { phoneNumber: next });
      queued += 1;
      if (queued >= BATCH_SIZE) {
        await batch.commit();
        batch = db.batch();
        queued = 0;
      }
    }

    if (snapshot.size < BATCH_SIZE) {
      break;
    }
  }

  if (APPLY && queued > 0) {
    await batch.commit();
  }

  if (unrecognized > 0) {
    return EXIT_UNRECOGNIZED;
  }
  if (!APPLY && changed > 0) {
    return EXIT_PENDING;
  }
  return EXIT_OK;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  () => {
    process.exitCode = EXIT_FAILED;
  },
);
