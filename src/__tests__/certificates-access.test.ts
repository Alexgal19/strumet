// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ files: new Map<string, string>() }));
const ROLES: Record<string, string> = { boss: 'admin', editor1: 'editor', guest1: 'guest' };

vi.mock('@/lib/firebase-admin', () => {
  const file = (name: string) => ({
    name,
    exists: async () => [state.files.has(name)],
    getMetadata: async () => [{ contentType: 'application/pdf' }],
    download: async () => [Buffer.from(state.files.get(name) ?? '')],
    save: async (data: Buffer) => void state.files.set(name, data.toString()),
    delete: async () => void state.files.delete(name),
  });
  const bucket = {
    file,
    getFiles: async ({ prefix }: { prefix: string }) => [[...state.files.keys()].filter((name) => name.startsWith(prefix)).map(file)],
  };
  return {
    getAdminApp: () => ({}),
    adminStorage: () => ({ bucket: () => bucket }),
    adminDb: () => ({ ref: (path: string) => ({ get: async () => ({ val: () => ROLES[path.split('/')[1]] ?? null }) }) }),
  };
});
// token testowy to po prostu uid; „zly” udaje token nieważny
vi.mock('firebase-admin', () => {
  const auth = () => ({
    verifyIdToken: async (token: string) => {
      if (token === 'zly') throw new Error('invalid token');
      return { uid: token };
    },
  });
  return { auth, default: { auth } };
});

import { NextRequest } from 'next/server';
import { DELETE, GET, POST } from '@/app/api/certificates/route';

const PATH = 'certificates/emp1.pdf';
const URL_BASE = 'http://localhost/api/certificates';
const headers = (token: string | null): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

const view = (token: string | null) => GET(new NextRequest(`${URL_BASE}?path=${encodeURIComponent(PATH)}`, { headers: headers(token) }));
const upload = (token: string | null) => {
  const body = new FormData();
  body.append('file', new File(['nowy'], 'skan.pdf', { type: 'application/pdf' }));
  body.append('empId', 'emp1');
  return POST(new NextRequest(URL_BASE, { method: 'POST', body, headers: headers(token) }));
};
const remove = (token: string | null) =>
  DELETE(new NextRequest(URL_BASE, { method: 'DELETE', body: JSON.stringify({ empId: 'emp1' }), headers: headers(token) }));

describe('/api/certificates: dostęp', () => {
  beforeEach(() => {
    state.files.clear();
    state.files.set(PATH, 'stary');
  });

  it.each([
    ['bez logowania', null],
    ['nieważny token', 'zly'],
    ['gość', 'guest1'],
    ['konto bez wpisu', 'bez-wpisu'],
  ])('%s: nie otworzy, nie zamieni i nie usunie pliku', async (_name, token) => {
    const responses = [await view(token), await upload(token), await remove(token)];
    expect(responses.map((response) => response.status)).toEqual([401, 401, 401]);
    expect(await responses[0].text()).not.toContain('stary');
    expect([...state.files]).toEqual([[PATH, 'stary']]);
  });

  it.each(['boss', 'editor1'])('%s: otwiera, zamienia i usuwa plik', async (token) => {
    const opened = await view(token);
    expect([opened.status, await opened.text()]).toEqual([200, 'stary']);
    expect((await upload(token)).status).toBe(200);
    expect(state.files.get(PATH)).toBe('nowy');
    expect((await remove(token)).status).toBe(200);
    expect(state.files.size).toBe(0);
  });
});
