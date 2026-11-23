import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { listaDzialan } from '@/lib/skrzynka/dane'
import { TYLKO_WLASCICIEL } from '@/lib/skrzynka/typy'

export const runtime = 'nodejs'

/** Dziennik automatycznych zmian w Gmailu (także próbnych), od najnowszych; `probne=1` - tylko próbne, `po` - kursor. */
export async function GET(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  const p = req.nextUrl.searchParams
  try {
    return NextResponse.json(await listaDzialan({ tylkoProbne: p.get('probne') === '1', po: p.get('po') }))
  } catch (e) {
    console.error('[skrzynka] dziennik działań:', e)
    return NextResponse.json({ error: 'Nie udało się wczytać dziennika - spróbuj ponownie.' }, { status: 500 })
  }
}
