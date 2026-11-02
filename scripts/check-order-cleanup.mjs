#!/usr/bin/env node

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const BATCH_SIZE = 500;
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) {
    return undefined;
  }
  return JSON.parse(raw);
}

function required(msg) {
  console.error(`✖ ${msg}`);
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
    console.log(
      `✔ TTL policy on orders/expireAt: ${policy?.ttlConfig?.state ?? 'NOT_SET'}`,
    );
  } else {
    console.warn(`⚠ Could not read TTL policy (HTTP ${policyRes.status})`);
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
      .limit(BATCH_SIZE);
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
    if (snapshot.size < BATCH_SIZE) {
      break;
    }
  }

  console.log(`✔ Done orders scanned: ${total}`);
  console.log(`✔ Still stale (expireAt in the past): ${stale}`);
  console.log(`✔ Within window (expireAt in the future): ${pending}`);
  console.log(`✔ Missing expireAt: ${missingExpireAt}`);
  console.log(`✔ Missing completedAt: ${missingCompletedAt}`);
  if (staleSamples.length > 0) {
    console.log('✔ Sample of stale docs still present:');
    for (const sample of staleSamples) {
      console.log(
        `   - ${sample.id} completedAt=${sample.completedAt} expireAt=${sample.expireAt}`,
      );
    }
  }

  if (stale === 0) {
    console.log('✔ Cleanup confirmed: no expired Done orders remain.');
  } else {
    console.log(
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
      .limit(BATCH_SIZE);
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
    if (snapshot.size < BATCH_SIZE) {
      break;
    }
  }

  console.log(`✔ Processed Cancelled orders scanned: ${cancelledTotal}`);
  console.log(`✔ Still stale (expireAt in the past): ${cancelledStale}`);
  console.log(`✔ Within window (expireAt in the future): ${cancelledPending}`);
  console.log(`✔ Missing expireAt: ${cancelledMissingExpireAt}`);
  console.log(`✔ Missing refundProcessedAt: ${cancelledMissingProcessedAt}`);
  if (cancelledSamples.length > 0) {
    console.log('✔ Sample of stale processed Cancelled docs still present:');
    for (const sample of cancelledSamples) {
      console.log(
        `   - ${sample.id} refundProcessedAt=${sample.refundProcessedAt} expireAt=${sample.expireAt}`,
      );
    }
  }
}

main().catch((error) => {
  console.error('✖ order-cleanup check failed:', error);
  process.exitCode = 1;
});
