/**
 * Odszyfrowanie pliku Excel zabezpieczonego hasłem (szyfrowanie „Agile”, MS-OFFCRYPTO 2.3.4.10–2.3.4.15),
 * w całości w przeglądarce (Web Crypto) – plik ani hasło nie opuszczają urządzenia.
 *
 * Zaszyfrowany xlsx to kontener OLE (CFB) ze strumieniami EncryptionInfo (XML z parametrami)
 * i EncryptedPackage (zwykły xlsx/zip zaszyfrowany AES-CBC w segmentach po 4096 bajtów).
 */
const OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const SEGMENT = 4096;
const BLOCK_VERIFIER_INPUT = new Uint8Array([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79]);
const BLOCK_VERIFIER_HASH = new Uint8Array([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e]);
const BLOCK_KEY = new Uint8Array([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6]);

export class WrongPasswordError extends Error {
  constructor() {
    super('Wrong password');
    this.name = 'WrongPasswordError';
  }
}

export class UnsupportedEncryptionError extends Error {
  constructor(detail: string) {
    super(`Unsupported encryption: ${detail}`);
    this.name = 'UnsupportedEncryptionError';
  }
}

export function isEncryptedOffice(data: Uint8Array): boolean {
  return OLE_MAGIC.every((b, i) => data[i] === b);
}

// ------------------------------------------------------------------ pomocnicze

const subtle = () => {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new UnsupportedEncryptionError('Web Crypto is not available');
  return s;
};

const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  parts.forEach(p => {
    out.set(p, o);
    o += p.length;
  });
  return out;
};

const u32le = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n, true);
  return b;
};

const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const utf16le = (s: string) => {
  const b = new Uint8Array(s.length * 2);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    b[i * 2] = c & 0xff;
    b[i * 2 + 1] = c >> 8;
  }
  return b;
};

/** Dopasowanie długości jak w specyfikacji: obcięcie albo dopełnienie bajtem 0x36. */
const fit = (b: Uint8Array, len: number) => {
  if (b.length >= len) return b.slice(0, len);
  const out = new Uint8Array(len).fill(0x36);
  out.set(b);
  return out;
};

const HASHES: Record<string, { name: string; size: number }> = {
  SHA512: { name: 'SHA-512', size: 64 },
  SHA384: { name: 'SHA-384', size: 48 },
  SHA256: { name: 'SHA-256', size: 32 },
  SHA1: { name: 'SHA-1', size: 20 },
};

const hasher = (alg: string) => {
  const h = HASHES[alg.toUpperCase().replace('-', '')];
  if (!h) throw new UnsupportedEncryptionError(`hash ${alg}`);
  return async (data: Uint8Array) => new Uint8Array(await subtle().digest(h.name, data as BufferSource));
};

/**
 * AES-CBC bez dopełnienia. Web Crypto wymaga poprawnego dopełnienia PKCS#7, więc dokładamy
 * jeden blok szyfrogramu, który po odszyfrowaniu daje pełny blok dopełnienia (16 × 0x10),
 * i odcinamy go z wyniku.
 */
const importAes = (keyBytes: Uint8Array) =>
  subtle().importKey('raw', keyBytes as BufferSource, 'AES-CBC', false, ['encrypt', 'decrypt']);

async function aesCbcDecryptNoPad(keyOrBytes: CryptoKey | Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = keyOrBytes instanceof Uint8Array ? await importAes(keyOrBytes) : keyOrBytes;
  const lastCipher = data.length >= 16 ? data.slice(data.length - 16) : iv;
  const padPlain = new Uint8Array(16).fill(16).map((v, i) => v ^ lastCipher[i]);
  // E(K, x) dla jednego bloku = pierwszy blok AES-CBC z IV = 0.
  const enc = new Uint8Array(
    await subtle().encrypt({ name: 'AES-CBC', iv: new Uint8Array(16) }, key, padPlain as BufferSource)
  );
  const extended = concat(data, enc.slice(0, 16));
  return new Uint8Array(await subtle().decrypt({ name: 'AES-CBC', iv: iv as BufferSource }, key, extended as BufferSource));
}

const attr = (xml: string, tag: string, name: string): string | undefined => {
  const el = new RegExp(`<(?:\\w+:)?${tag}\\b[^>]*>`).exec(xml)?.[0];
  return el ? new RegExp(`\\b${name}="([^"]*)"`).exec(el)?.[1] : undefined;
};

// ------------------------------------------------------------------ główna funkcja

/** Odszyfrowuje zaszyfrowany xlsx; zwraca bajty zwykłego pliku xlsx (zip). */
export async function decryptOfficeFile(data: Uint8Array, password: string): Promise<Uint8Array> {
  const { CFB } = await import('xlsx');
  const cfb = CFB.read(data, { type: 'array' });
  const stream = (name: string) => {
    const entry: { content?: ArrayLike<number> } | null = CFB.find(cfb, name);
    if (!entry?.content) throw new UnsupportedEncryptionError(`missing ${name}`);
    return Uint8Array.from(entry.content as ArrayLike<number>);
  };

  const info = stream('EncryptionInfo');
  const major = info[0] | (info[1] << 8);
  const minor = info[2] | (info[3] << 8);
  if (major !== 4 || minor !== 4) throw new UnsupportedEncryptionError(`version ${major}.${minor} (only Agile 4.4)`);
  const xml = new TextDecoder('utf-8').decode(info.slice(8));

  const kd = {
    salt: b64(attr(xml, 'keyData', 'saltValue') ?? ''),
    hash: attr(xml, 'keyData', 'hashAlgorithm') ?? 'SHA512',
    blockSize: Number(attr(xml, 'keyData', 'blockSize') ?? 16),
    cipher: attr(xml, 'keyData', 'cipherAlgorithm') ?? 'AES',
    chaining: attr(xml, 'keyData', 'cipherChaining') ?? 'ChainingModeCBC',
  };
  const ek = {
    spin: Number(attr(xml, 'encryptedKey', 'spinCount') ?? 100000),
    salt: b64(attr(xml, 'encryptedKey', 'saltValue') ?? ''),
    hash: attr(xml, 'encryptedKey', 'hashAlgorithm') ?? 'SHA512',
    keyBits: Number(attr(xml, 'encryptedKey', 'keyBits') ?? 256),
    verifierInput: b64(attr(xml, 'encryptedKey', 'encryptedVerifierHashInput') ?? ''),
    verifierHash: b64(attr(xml, 'encryptedKey', 'encryptedVerifierHashValue') ?? ''),
    keyValue: b64(attr(xml, 'encryptedKey', 'encryptedKeyValue') ?? ''),
  };
  if (kd.cipher !== 'AES' || kd.chaining !== 'ChainingModeCBC') {
    throw new UnsupportedEncryptionError(`${kd.cipher}/${kd.chaining}`);
  }

  // Klucz z hasła: H0 = H(sól + hasło), potem spinCount razy H(i + H).
  const H = hasher(ek.hash);
  let h = await H(concat(ek.salt, utf16le(password)));
  const buf = new Uint8Array(4 + h.length);
  const view = new DataView(buf.buffer);
  for (let i = 0; i < ek.spin; i++) {
    view.setUint32(0, i, true);
    buf.set(h, 4);
    h = await H(buf);
  }
  const keyLen = ek.keyBits / 8;
  const derive = async (block: Uint8Array) => fit(await H(concat(h, block)), keyLen);

  // Sprawdzenie hasła (weryfikator).
  const verifierInput = (await aesCbcDecryptNoPad(await derive(BLOCK_VERIFIER_INPUT), ek.salt, ek.verifierInput)).slice(
    0,
    ek.salt.length
  );
  const verifierHash = await aesCbcDecryptNoPad(await derive(BLOCK_VERIFIER_HASH), ek.salt, ek.verifierHash);
  const expected = await H(verifierInput);
  if (!expected.every((b, i) => b === verifierHash[i])) throw new WrongPasswordError();

  const secretKey = await importAes(
    (await aesCbcDecryptNoPad(await derive(BLOCK_KEY), ek.salt, ek.keyValue)).slice(0, keyLen)
  );

  // Pakiet: 8 bajtów rozmiaru, potem segmenty 4096 B, IV = H(sól keyData + nr segmentu).
  const KH = hasher(kd.hash);
  const pkg = stream('EncryptedPackage');
  const size = Number(new DataView(pkg.buffer, pkg.byteOffset, 8).getBigUint64(0, true));
  const body = pkg.slice(8);
  const out = new Uint8Array(Math.ceil(body.length / 16) * 16);
  for (let seg = 0, off = 0; off < body.length; seg++, off += SEGMENT) {
    let chunk = body.slice(off, off + SEGMENT);
    if (chunk.length % 16) chunk = concat(chunk, new Uint8Array(16 - (chunk.length % 16)));
    const iv = fit(await KH(concat(kd.salt, u32le(seg))), kd.blockSize);
    out.set(await aesCbcDecryptNoPad(secretKey, iv, chunk), off);
  }
  return out.slice(0, size);
}
