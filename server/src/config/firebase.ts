import { getApps, initializeApp } from 'firebase-admin/app';

export function ensureFirebaseAdminApp(): void {
  if (getApps().length > 0) {
    return;
  }
  const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCLOUD_PROJECT;

  initializeApp(projectId ? { projectId } : {});
}
