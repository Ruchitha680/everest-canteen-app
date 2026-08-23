import { cert, getApps, initializeApp } from 'firebase-admin/app';

interface ServiceAccountJson {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

function serviceAccountCredential() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) {
    return undefined;
  }
  const parsed = JSON.parse(raw) as ServiceAccountJson;
  return cert({
    projectId: parsed.project_id,
    clientEmail: parsed.client_email,
    privateKey: parsed.private_key?.replace(/\\n/g, '\n'),
  });
}

export function ensureFirebaseAdminApp(): void {
  if (getApps().length > 0) {
    return;
  }
  const credential = serviceAccountCredential();
  if (credential) {
    initializeApp({ credential });
    return;
  }
  const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCLOUD_PROJECT;

  initializeApp(projectId ? { projectId } : {});
}
