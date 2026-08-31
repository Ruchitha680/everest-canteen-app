import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { JWT } from 'google-auth-library';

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
  await getAuth().deleteUser(uid);
  console.log('deleted existing user', uid);
} catch (error) {
  console.log(
    'deleteUser:',
    error && typeof error === 'object' && 'code' in error
      ? error.code
      : String(error),
  );
}

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '{}');
const projectId =
  serviceAccount.project_id ??
  process.env.FIREBASE_PROJECT_ID ??
  process.env.GOOGLE_CLOUD_PROJECT;

const jwt = new JWT({
  email: serviceAccount.client_email,
  key: serviceAccount.private_key,
  scopes: ['https://www.googleapis.com/auth/firebaseauth.admin'],
});
const token = await jwt.getAccessToken();

const body = {
  users: [
    {
      uid,
      email,
      displayName: 'Ramesh',
      emailVerified: true,
      passwordHash: Buffer.from(password, 'utf8').toString('base64'),
    },
  ],
};

const response = await fetch(
  `https://identitytoolkit.googleapis.com/v1/projects/${projectId}:importAccounts`,
  {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token.token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  },
);

const text = await response.text();
console.log('importAccounts status:', response.status);
console.log('importAccounts body:', text.slice(0, 500));
console.log('done');
