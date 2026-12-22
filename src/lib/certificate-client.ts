import { getFirebaseServices } from '@/lib/firebase';
import { certificateViewUrl } from '@/lib/certificate-url';

const API_PATH = '/api/certificates';

/** Żądanie do API certyfikatów z tokenem zalogowanej osoby (serwer wpuszcza administratora i redaktora). */
export async function certificateRequest(url: string = API_PATH, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  // Token trafia wyłącznie do naszego API, nigdy pod obcy adres zapisany w rekordzie
  if (url.startsWith(API_PATH)) {
    const token = await getFirebaseServices()?.auth?.currentUser?.getIdToken();
    if (!token) throw new Error('unauthenticated');
    headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetch(url, { ...init, headers });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

export async function fetchCertificate(certificateUrl: string): Promise<Blob> {
  return (await certificateRequest(certificateViewUrl(certificateUrl))).blob();
}
