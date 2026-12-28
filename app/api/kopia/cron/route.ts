import { NextResponse, type NextRequest } from 'next/server'
import { kopiaTygodniowa } from '@/lib/kopia/kopia'

export const runtime = 'nodejs'
export const maxDuration = 60

/** Osobno od crona Skrzynki, żeby kopia nie zjadała mu czasu; godzinę wcześniej, żeby poranny mail znał wynik. */
export async function GET(req: NextRequest) {
  const sekret = process.env.CRON_SECRET
  if (!sekret || req.headers.get('authorization') !== `Bearer ${sekret}`) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  }
  const wynik = await kopiaTygodniowa(new Date())
  return NextResponse.json({ wynik }, { status: wynik !== 'jeszcze-nie' && wynik.blad ? 500 : 200 })
}
