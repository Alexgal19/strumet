import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { verifyAdmin } from '@/lib/server/verify-admin';
import { createMuseKey, MUSE_CONNECTOR_PATH, type MuseConnectorRecord } from '@/lib/muse/key';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };
const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });

async function audit(uid: string, action: string) {
  const email = (await adminDb().ref(`users/${uid}/email`).get()).val();
  await adminDb().ref('auditLog').push({
    at: new Date().toISOString(),
    user: typeof email === 'string' ? email : uid,
    action,
    details: 'Konektor Muse',
  });
}

/** Stan połączenia (bez klucza — nie da się go odczytać ponownie). */
export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) return unauthorized();
  const record = (await adminDb().ref(MUSE_CONNECTOR_PATH).get()).val() as MuseConnectorRecord | null;
  return NextResponse.json(
    { active: !!record?.keyHash, createdAt: record?.createdAt ?? null, lastUsedAt: record?.lastUsedAt ?? null },
    { headers }
  );
}

/** Tworzy nowy klucz; poprzedni od razu przestaje działać. */
export async function POST(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) return unauthorized();
  const { key, keyHash } = createMuseKey();
  const record: MuseConnectorRecord = { keyHash, createdAt: new Date().toISOString() };
  await adminDb().ref(MUSE_CONNECTOR_PATH).set(record);
  await audit(uid, 'Utworzono klucz Muse');
  return NextResponse.json({ key, createdAt: record.createdAt }, { headers });
}

export async function DELETE(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) return unauthorized();
  await adminDb().ref(MUSE_CONNECTOR_PATH).remove();
  await audit(uid, 'Odłączono Muse');
  return NextResponse.json({ active: false }, { headers });
}
