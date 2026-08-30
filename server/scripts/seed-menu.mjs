import { readFileSync } from 'node:fs';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function ensureApp() {
  if (getApps().length > 0) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (raw) {
    const parsed = JSON.parse(raw);
    initializeApp({
      credential: cert({
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key?.replace(/\\n/g, '\n'),
      }),
    });
    return;
  }
  const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCLOUD_PROJECT;
  initializeApp(projectId ? { projectId } : {});
}

const items = JSON.parse(
  readFileSync(new URL('./menu-items.json', import.meta.url), 'utf8'),
);

ensureApp();
// Same named database the app reads/writes — never `(default)`.
const db = getFirestore(
  getApp(),
  process.env.FIRESTORE_DATABASE_ID ?? 'canteen',
);

let written = 0;
for (let i = 0; i < items.length; i += 400) {
  const batch = db.batch();
  for (const { id, name, price, available } of items.slice(i, i + 400)) {
    batch.set(
      db.collection('menuItems').doc(id),
      {
        name,
        price,
        available,
      },
      { merge: true },
    );
    written += 1;
  }
  await batch.commit();
}

console.log(`Seeded ${written} menuItems documents.`);
