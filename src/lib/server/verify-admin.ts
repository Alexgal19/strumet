import * as admin from 'firebase-admin';
import { getAdminApp, adminDb } from '@/lib/firebase-admin';

/** Zwraca uid, gdy żądanie niesie ważny token Firebase administratora; inaczej null. */
export async function verifyAdmin(request: Request): Promise<string | null> {
  const header = request.headers.get('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const app = getAdminApp();
    const decoded = await admin.auth(app).verifyIdToken(token);
    const roleSnapshot = await adminDb().ref(`users/${decoded.uid}/role`).get();
    if (roleSnapshot.val() !== 'admin') return null;
    return decoded.uid;
  } catch {
    return null;
  }
}
