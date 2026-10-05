import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const [emailArg, fullNameArg, phoneArg, roleArg] = process.argv.slice(2);
const email = (emailArg ?? 'divya@everest.engineering').trim().toLowerCase();
const fullName = fullNameArg ?? 'Divya Swarupa';
const phoneNumber = phoneArg ?? '+919876543210';
const role = roleArg === 'chef' ? 'chef' : 'user';

function bootAdmin() {
  if (getApps().length > 0) {
    return getApps()[0];
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  const credential =
    raw && raw.length > 0
      ? cert(JSON.parse(raw))
      : cert({
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
          projectId: process.env.FIREBASE_PROJECT_ID,
        });
  return initializeApp({ credential });
}

async function main() {
  const databaseId = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';
  const db = getFirestore(bootAdmin(), databaseId);
  const existing = await db
    .collection('users')
    .where('email', '==', email)
    .limit(1)
    .get();

  if (!existing.empty) {
    console.log(
      `users doc for ${email} already exists: ${existing.docs[0].id}`,
    );
    return;
  }

  const now = new Date();
  const docRef = db.collection('users').doc();
  await docRef.set({
    uid: docRef.id,
    fullName,
    email,
    phoneNumber,
    createdAt: now,
    updatedAt: now,
    profileComplete: true,
    role,
    status: 'active',
  });
  console.log(`seeded users/${docRef.id} for ${email}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
