import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

if (getApps().length === 0) {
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
  } else {
    initializeApp(
      process.env.FIREBASE_PROJECT_ID
        ? { projectId: process.env.FIREBASE_PROJECT_ID }
        : {},
    );
  }
}

const email = 'ramesh@gmail.com';
const uid = '0UPJUb0G1rMkQ2rQk5cUXH6pKtq2';
const password = '31@aug26';

try {
  const existing = await getAuth().getUserByEmail(email);
  console.log('existing user:', existing.uid, existing.email);
} catch (error) {
  console.log(
    'getUserByEmail failed:',
    error && typeof error === 'object' && 'code' in error ? error.code : error,
  );
}

const result = await getAuth().importUsers(
  [
    {
      uid,
      email,
      displayName: 'Ramesh',
      emailVerified: true,
      passwordHash: Buffer.from(password),
    },
  ],
  { replaceExistingUsers: true },
);

console.log('importUsers result:', JSON.stringify(result));
console.log('done');
