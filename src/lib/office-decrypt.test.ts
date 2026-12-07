// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { decryptOfficeFile, isEncryptedOffice, WrongPasswordError } from './office-decrypt';

const fixture = () => new Uint8Array(readFileSync(join(__dirname, '__fixtures__', 'enova-encrypted.xlsx')));

describe('decryptOfficeFile', () => {
  it('detects an encrypted file', () => {
    expect(isEncryptedOffice(fixture())).toBe(true);
  });

  it('decrypts an Agile-encrypted xlsx with the right password', { timeout: 60000 }, async () => {
    const plain = await decryptOfficeFile(fixture(), 'test123');
    expect(isEncryptedOffice(plain)).toBe(false);
    const wb = XLSX.read(plain, { type: 'array' });
    expect(wb.SheetNames).toEqual(['2026']);
    expect(wb.Sheets['2026']['C5'].v).toBe('Kowalski Jan');
  });

  it('rejects a wrong password', { timeout: 60000 }, async () => {
    await expect(decryptOfficeFile(fixture(), 'zle-haslo')).rejects.toBeInstanceOf(WrongPasswordError);
  });
});
