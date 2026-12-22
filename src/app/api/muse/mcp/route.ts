import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { adminDb } from '@/lib/firebase-admin';
import { isMuseKeyValid, MUSE_CONNECTOR_PATH, type MuseConnectorRecord } from '@/lib/muse/key';
import { createMuseServer, type MuseStore } from '@/lib/muse/tools';
import { loadHarmonogramData } from '@/lib/server/harmonogram-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 64_000;
const LAST_USED_STEP_MS = 60_000;

const store: MuseStore = {
  list: async (path) => (await adminDb().ref(path).get()).val() ?? {},
  push: async (path, value) => (await adminDb().ref(path).push(value)).key ?? '',
  update: (path, value) => adminDb().ref(path).update(value),
  harmonogram: loadHarmonogramData,
};

const problem = (status: number, message: string, headers: Record<string, string> = {}) =>
  Response.json(
    { jsonrpc: '2.0', error: { code: -32000, message }, id: null },
    { status, headers: { 'Cache-Control': 'no-store', ...headers } }
  );

/**
 * Konektor MCP (Streamable HTTP, bez sesji) dla asystenta Muse.
 * Dostęp wyłącznie z kluczem utworzonym w Konfiguracja → Asystent Muse.
 */
export async function POST(request: Request) {
  try {
    const connector = adminDb().ref(MUSE_CONNECTOR_PATH);
    const record = (await connector.get()).val() as MuseConnectorRecord | null;
    if (!isMuseKeyValid(request.headers.get('authorization'), record?.keyHash)) {
      return problem(401, 'Brak dostępu.', { 'WWW-Authenticate': 'Bearer' });
    }

    const body = await request.text();
    if (Buffer.byteLength(body) > MAX_BODY_BYTES) return problem(413, 'Żądanie jest za duże.');

    const now = Date.now();
    if (now - (Date.parse(record?.lastUsedAt ?? '') || 0) > LAST_USED_STEP_MS) {
      await connector.update({ lastUsedAt: new Date(now).toISOString() });
    }

    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await createMuseServer(store).connect(transport);
    const response = await transport.handleRequest(new Request(request.url, { method: 'POST', headers: request.headers, body }));
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('muse/mcp error:', error);
    return problem(500, 'Błąd serwera.');
  }
}

const notAllowed = () => problem(405, 'Method not allowed.', { Allow: 'POST' });
export const GET = notAllowed;
export const DELETE = notAllowed;
