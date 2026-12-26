import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { BladSkrzynki, komunikatBledu } from '@/lib/skrzynka/google'
import { raportUzgodnienia, uzgodnij } from '@/lib/skrzynka/synchronizacja'
import { TYLKO_WLASCICIEL } from '@/lib/skrzynka/typy'

export const runtime = 'nodejs'
export const maxDuration = 60

/** Tyle wątków na żądanie mieści się w czasie jednej funkcji - większą listę dzieli przeglądarka. */
const MAKS_NARAZ = 25

/** Raport: co po włączeniu etykiet zmieni się w Gmailu. Tylko odczyt. */
export async function GET(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  try {
    return NextResponse.json(await raportUzgodnienia())
  } catch (e) {
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}

/** Zastosowanie pozycji raportu, które właściciel zaakceptował. */
export async function POST(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  const ids = ((await req.json().catch(() => null)) as { ids?: unknown } | null)?.ids
  if (!Array.isArray(ids) || !ids.length || ids.length > MAKS_NARAZ || !ids.every((x) => typeof x === 'string' && x)) {
    return NextResponse.json({ error: 'Nieprawidłowa lista wątków' }, { status: 400 })
  }
  try {
    return NextResponse.json({ sprawdzone: await uzgodnij(ids as string[]) })
  } catch (e) {
    if (e instanceof BladSkrzynki && e.rodzaj === 'wylaczona') {
      return NextResponse.json({ error: 'Włącz „Etykiety w Gmailu” i wyłącz tryb próbny - dopiero wtedy raport można zastosować.' }, { status: 409 })
    }
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}
