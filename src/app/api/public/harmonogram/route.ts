import { NextResponse } from 'next/server';
import { loadHarmonogramData } from '@/lib/server/harmonogram-data';

export const dynamic = 'force-dynamic';

/**
 * Publiczny (bez logowania) endpoint tylko do ODCZYTU danych harmonogramu obsady.
 * Zwraca wyłącznie minimalny zestaw pól — bez danych wrażliwych (karty, szafki itd.).
 */
export async function GET() {
  try {
    const data = await loadHarmonogramData();

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('public/harmonogram error:', error);
    return NextResponse.json({ error: 'Błąd pobierania danych.' }, { status: 500 });
  }
}
