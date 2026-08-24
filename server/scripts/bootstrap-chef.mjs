import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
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

const email = (process.env.EXPO_PUBLIC_CHEF_EMAIL ?? '').trim().toLowerCase();
const password = process.env.EXPO_PUBLIC_CHEF_PASSWORD ?? '';

if (!email || !password) {
  console.error(
    'Set EXPO_PUBLIC_CHEF_EMAIL and EXPO_PUBLIC_CHEF_PASSWORD before running.',
  );
  process.exit(1);
}

ensureApp();

try {
  const user = await getAuth().getUserByEmail(email);
  await getAuth().updateUser(user.uid, { password, emailVerified: true });
  console.log(`Updated existing chef auth user ${user.uid} (${email}).`);
} catch (error) {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'auth/user-not-found'
  ) {
    const user = await getAuth().createUser({
      email,
      password,
      emailVerified: true,
      displayName: 'Kitchen Chef',
    });
    console.log(`Created chef auth user ${user.uid} (${email}).`);
  } else {
    throw error;
  }
}

// Same named database the app reads/writes — never `(default)`.
await getFirestore(getApp(), process.env.FIRESTORE_DATABASE_ID ?? 'canteen')
  .collection('config')
  .doc('chefEmail')
  .set({ email }, { merge: true });
console.log(`Seeded config/chefEmail = ${email}.`);
console.log('Chef sign-in is now live against Firebase Auth.');
