import * as admin from 'firebase-admin';
import { getAdminApp, adminDb } from '@/lib/firebase-admin';

/** Zwraca uid, gdy żądanie niesie ważny token Firebase użytkownika z jedną z podanych ról; inaczej null. */
async function verifyRole(request: Request, roles: string[]): Promise<string | null> {
  const header = request.headers.get('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const app = getAdminApp();
    const decoded = await admin.auth(app).verifyIdToken(token);
    const roleSnapshot = await adminDb().ref(`users/${decoded.uid}/role`).get();
    return roles.includes(roleSnapshot.val()) ? decoded.uid : null;
  } catch {
    return null;
  }
}

export const verifyAdmin = (request: Request) => verifyRole(request, ['admin']);

/** Administrator lub redaktor — osoby, które pracują na danych kadrowych. */
export const verifyStaff = (request: Request) => verifyRole(request, ['admin', 'editor']);
