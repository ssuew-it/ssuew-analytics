import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { bazaAdmin } from '@/lib/firebase/admin'
import { czytajStanKopii, nazwaKopii, zrobKopieCalosci } from '@/lib/kopia/kopia'
import { zbierzKopie } from '@/lib/kopia/zbierz'

export const runtime = 'nodejs'
export const maxDuration = 60

const ODMOWA = 'Kopia zapasowa jest tylko dla właściciela'
const awaria = (e: unknown) => {
  console.error('[kopia]', e)
  return NextResponse.json({ error: 'Kopia chwilowo niedostępna - spróbuj ponownie' }, { status: 500 })
}

/** Stan ostatniej kopii, a z `?plik=1` sama kopia do pobrania na dysk komputera. */
export async function GET(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, ODMOWA)
  if (odmowa) return odmowa
  try {
    if (req.nextUrl.searchParams.get('plik') !== '1') return NextResponse.json(await czytajStanKopii())
    const teraz = new Date()
    return new NextResponse(JSON.stringify(await zbierzKopie(bazaAdmin(), teraz)), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="${nazwaKopii(teraz)}"`, 'cache-control': 'no-store' },
    })
  } catch (e) {
    return awaria(e)
  }
}

/** „Zrób kopię teraz”. */
export async function POST(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, ODMOWA)
  if (odmowa) return odmowa
  try {
    const s = await zrobKopieCalosci(new Date())
    return s.blad ? NextResponse.json({ error: s.blad }, { status: 409 }) : NextResponse.json(s)
  } catch (e) {
    return awaria(e)
  }
}
