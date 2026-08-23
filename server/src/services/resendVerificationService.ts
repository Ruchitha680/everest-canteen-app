import { randomBytes } from 'node:crypto';
import { auth } from 'firebase-admin';
import { ensureFirebaseAdminApp } from '../config/firebase';

export async function rotatePasswordForResend(email: string): Promise<string> {
  ensureFirebaseAdminApp();
  const user = await auth().getUserByEmail(email);
  const tempPassword = randomBytes(24).toString('base64url');
  await auth().updateUser(user.uid, { password: tempPassword });
  return tempPassword;
}
