#!/usr/bin/env node

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import { logError, logInfo, logWarn } from './cli-logger.mjs';
import { TTL_BATCH_SIZE } from './order-ttl-constants.mjs';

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
      'FIREBASE_SERVICE_ACCOUNT is not set. Run `npm run ttl:check:dev` ' +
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

  const credential = getApps()[0].options.credential;
  const { access_token } = await credential.getAccessToken();
  const fieldUrl =
    `https://firestore.googleapis.com/v1/projects/${projectId}/` +
    `databases/${FIRESTORE_DATABASE_ID}/collectionGroups/orders/fields/expireAt`;
  const policyRes = await fetch(fieldUrl, {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (policyRes.ok) {
    const policy = await policyRes.json();
    logInfo(
      `✔ TTL policy on orders/expireAt: ${policy?.ttlConfig?.state ?? 'NOT_SET'}`,
    );
  } else {
    logWarn(`⚠ Could not read TTL policy (HTTP ${policyRes.status})`);
  }

  const now = Date.now();
  let total = 0;
  let stale = 0;
  let pending = 0;
  let missingExpireAt = 0;
  let missingCompletedAt = 0;
  const staleSamples = [];
  let cursor;

  for (;;) {
    const queryRef = db
      .collection('orders')
      .where('status', '==', 'Done')
      .limit(TTL_BATCH_SIZE);
    const snapshot = await (
      cursor ? queryRef.startAfter(cursor) : queryRef
    ).get();
    if (snapshot.empty) {
      break;
    }

    for (const doc of snapshot.docs) {
      const data = doc.data();
      total += 1;
      const expire = data.expireAt instanceof Timestamp ? data.expireAt : null;
      if (!expire) {
        missingExpireAt += 1;
      } else if (expire.toMillis() < now) {
        stale += 1;
        if (staleSamples.length < 5) {
          staleSamples.push({
            id: doc.id,
            completedAt: data.completedAt ?? null,
            expireAt: expire.toDate().toISOString(),
          });
        }
      } else {
        pending += 1;
      }
      if (!data.completedAt) {
        missingCompletedAt += 1;
      }
    }

    cursor = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.size < TTL_BATCH_SIZE) {
      break;
    }
  }

  logInfo(`✔ Done orders scanned: ${total}`);
  logInfo(`✔ Still stale (expireAt in the past): ${stale}`);
  logInfo(`✔ Within window (expireAt in the future): ${pending}`);
  logInfo(`✔ Missing expireAt: ${missingExpireAt}`);
  logInfo(`✔ Missing completedAt: ${missingCompletedAt}`);
  if (staleSamples.length > 0) {
    logInfo('✔ Sample of stale docs still present:');
    for (const sample of staleSamples) {
      logInfo(
        `   - ${sample.id} completedAt=${sample.completedAt} expireAt=${sample.expireAt}`,
      );
    }
  }

  if (stale === 0) {
    logInfo('✔ Cleanup confirmed: no expired Done orders remain.');
  } else {
    logInfo(
      `⚠ ${stale} expired Done order(s) still present. Firestore TTL should ` +
        'sweep them within ~24-48h; the nightly cleanup function will remove ' +
        'them on its next run once PR #186 is merged and deployed.',
    );
  }

  let cancelledTotal = 0;
  let cancelledStale = 0;
  let cancelledPending = 0;
  let cancelledMissingExpireAt = 0;
  let cancelledMissingProcessedAt = 0;
  const cancelledSamples = [];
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
    if (snapshot.empty) {
      break;
    }

    for (const doc of snapshot.docs) {
      const data = doc.data();
      cancelledTotal += 1;
      const expire = data.expireAt instanceof Timestamp ? data.expireAt : null;
      if (!expire) {
        cancelledMissingExpireAt += 1;
      } else if (expire.toMillis() < now) {
        cancelledStale += 1;
        if (cancelledSamples.length < 5) {
          cancelledSamples.push({
            id: doc.id,
            refundProcessedAt: data.refundProcessedAt ?? null,
            expireAt: expire.toDate().toISOString(),
          });
        }
      } else {
        cancelledPending += 1;
      }
      if (!data.refundProcessedAt) {
        cancelledMissingProcessedAt += 1;
      }
    }

    cursor = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.size < TTL_BATCH_SIZE) {
      break;
    }
  }

  logInfo(`✔ Processed Cancelled orders scanned: ${cancelledTotal}`);
  logInfo(`✔ Still stale (expireAt in the past): ${cancelledStale}`);
  logInfo(`✔ Within window (expireAt in the future): ${cancelledPending}`);
  logInfo(`✔ Missing expireAt: ${cancelledMissingExpireAt}`);
  logInfo(`✔ Missing refundProcessedAt: ${cancelledMissingProcessedAt}`);
  if (cancelledSamples.length > 0) {
    logInfo('✔ Sample of stale processed Cancelled docs still present:');
    for (const sample of cancelledSamples) {
      logInfo(
        `   - ${sample.id} refundProcessedAt=${sample.refundProcessedAt} expireAt=${sample.expireAt}`,
      );
    }
  }
}

main().catch((error) => {
  logError('✖ order-cleanup check failed:', error);
  process.exitCode = 1;
});
