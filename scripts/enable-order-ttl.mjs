#!/usr/bin/env node
/**
 * One-time infrastructure bootstrap for spec 013: activates Firestore's
 * native TTL on the `orders` collection group (`expireAt` field) and backfills
 * legacy `Done` orders that predate the feature with the configured retention
 * window (TTL only deletes documents that carry the field, so without the
 * backfill those historical orders would never be removed).
 *
 * Requires the same firebase-admin credential the server uses
 * (`FIREBASE_SERVICE_ACCOUNT` env JSON, typically injected via
 * `infisical run --env=dev`). Idempotent — safe to re-run.
 *
 * Usage:
 *   npm run ttl:enable              # env already present
 *   npm run ttl:enable:dev          # pulls creds from Infisical dev env
 */
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import { logError, logInfo } from './cli-logger.mjs';
import {
  CANCELLED_REFUND_TTL_DAYS,
  MS_PER_DAY,
  MS_PER_HOUR,
  ORDER_TTL_HOURS,
  TTL_BATCH_SIZE,
} from './order-ttl-constants.mjs';

const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) {
    return undefined;
  }
  return JSON.parse(raw);
}

function required(msg) {
  logError(`✖ ${msg}`);
  process.exitCode = 1;
  return null;
}

async function main() {
  const serviceAccount = loadServiceAccount();
  if (!serviceAccount) {
    return required(
      'FIREBASE_SERVICE_ACCOUNT is not set. Run `npm run ttl:enable:dev` ' +
        '(Infisical dev env) or export the service-account JSON first.',
    );
  }

  const projectId =
    serviceAccount.project_id ??
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GOOGLE_CLOUD_PROJECT;
  if (!projectId) {
    return required('Could not resolve the Firebase project id.');
  }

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

  // 1) Activate the TTL policy on orders/expireAt (idempotent).
  const credential = getApps()[0].options.credential;
  const { access_token } = await credential.getAccessToken();
  const fieldUrl =
    `https://firestore.googleapis.com/v1/projects/${projectId}/` +
    `databases/${FIRESTORE_DATABASE_ID}/collectionGroups/orders/fields/expireAt` +
    '?updateMask=ttlConfig';

  const policyRes = await fetch(fieldUrl, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ttlConfig: { state: 'ACTIVE' } }),
  });
  if (!policyRes.ok) {
    const detail = await policyRes.text();
    return required(
      `Failed to activate the TTL policy (${policyRes.status}): ${detail}`,
    );
  }
  const policy = await policyRes.json();
  const state = policy?.ttlConfig?.state ?? 'ACTIVE';
  logInfo(`✔ TTL policy ${state} on orders/expireAt`);

  // 2) Backfill legacy Done orders that lack expireAt.
  let backfilled = 0;
  let cursor;

  for (;;) {
    const queryRef = db
      .collection('orders')
      .where('status', '==', 'Done')
      .limit(TTL_BATCH_SIZE);
    const snapshot = await (
      cursor ? queryRef.startAfter(cursor) : queryRef
    ).get();

    const docs = snapshot.docs.filter(
      (doc) => !(doc.data().expireAt instanceof Timestamp),
    );
    if (docs.length > 0) {
      const now = new Date();
      const expireAt = Timestamp.fromDate(
        new Date(now.getTime() + ORDER_TTL_HOURS * MS_PER_HOUR),
      );
      const batch = db.batch();
      for (const doc of docs) {
        batch.update(doc.ref, {
          completedAt: doc.data().completedAt ?? now.toISOString(),
          expireAt,
        });
      }
      await batch.commit();
      backfilled += docs.length;
      logInfo(`✔ Backfilled ${docs.length} legacy Done order(s)`);
    }

    if (snapshot.size < TTL_BATCH_SIZE) {
      break;
    }
    cursor = snapshot.docs[snapshot.docs.length - 1];
  }

  logInfo(
    `✔ Done: TTL ACTIVE on orders.expireAt, ${backfilled} legacy order(s) backfilled`,
  );

  let cancelledBackfilled = 0;
  cursor = undefined;

  for (;;) {
    const queryRef = db
      .collection('orders')
      .where('status', '==', 'Cancelled')
      .where('refundStatus', '==', 'processed')
      .limit(TTL_BATCH_SIZE);
    const snapshot = await (
      cursor ? queryRef.startAfter(cursor) : queryRef
    ).get();

    const docs = snapshot.docs.filter(
      (doc) => !(doc.data().expireAt instanceof Timestamp),
    );
    if (docs.length > 0) {
      const now = Date.now();
      const batch = db.batch();
      for (const doc of docs) {
        const data = doc.data();
        const processedMs = Date.parse(data.refundProcessedAt ?? '');
        const cancelledMs = Date.parse(data.cancelledAt ?? '');
        const baseMs = Number.isNaN(processedMs)
          ? Number.isNaN(cancelledMs)
            ? now
            : cancelledMs
          : processedMs;
        const expireAt = Timestamp.fromDate(
          new Date(baseMs + CANCELLED_REFUND_TTL_DAYS * MS_PER_DAY),
        );
        batch.update(doc.ref, { expireAt });
      }
      await batch.commit();
      cancelledBackfilled += docs.length;
      logInfo(`✔ Backfilled ${docs.length} processed Cancelled order(s)`);
    }

    if (snapshot.size < TTL_BATCH_SIZE) {
      break;
    }
    cursor = snapshot.docs[snapshot.docs.length - 1];
  }

  logInfo(
    `✔ Cancelled: ${cancelledBackfilled} processed order(s) received a ${CANCELLED_REFUND_TTL_DAYS}-day expireAt`,
  );
}

main().catch((error) => {
  logError('✖ enable-order-ttl failed:', error);
  process.exitCode = 1;
});
