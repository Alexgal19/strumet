import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Klucz dostępu konektora Muse. W bazie trzymamy tylko skrót (sha256) — sam klucz
 * administrator widzi jeden raz, przy utworzeniu.
 */
export const MUSE_CONNECTOR_PATH = 'museConnector';
const KEY_PREFIX = 'bst_muse_';

export interface MuseConnectorRecord {
  keyHash: string;
  createdAt: string;
  lastUsedAt?: string;
}

export function hashMuseKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export function createMuseKey(): { key: string; keyHash: string } {
  const key = KEY_PREFIX + randomBytes(32).toString('base64url');
  return { key, keyHash: hashMuseKey(key) };
}

/** Czy nagłówek Authorization zawiera klucz odpowiadający zapisanemu skrótowi. */
export function isMuseKeyValid(authorization: string | null, keyHash: unknown): boolean {
  const key = /^Bearer (\S+)$/i.exec(authorization ?? '')?.[1];
  if (!key || typeof keyHash !== 'string' || !/^[0-9a-f]{64}$/.test(keyHash)) return false;
  return timingSafeEqual(Buffer.from(hashMuseKey(key), 'hex'), Buffer.from(keyHash, 'hex'));
}
