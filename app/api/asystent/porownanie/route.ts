import { NextResponse, type NextRequest } from 'next/server'
import { ulozOdprawe } from '@/lib/asystent/dane'
import { komunikatBledu, WARIANTY, type Wariant } from '@/lib/asystent/gemini'
import { obrazTeraz } from '@/lib/asystent/obraz'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { ustawieniaAsystentaRef } from '@/lib/firebase/admin'

export const runtime = 'nodejs'
export const maxDuration = 240

async function wariantZ(req: NextRequest): Promise<Wariant | null> {
  const w = ((await req.json().catch(() => null)) as { wariant?: unknown } | null)?.wariant
  return WARIANTY.find((x) => x === w) ?? null
}
const ZLY = () => NextResponse.json({ error: 'Nieznany model' }, { status: 400 })

/** Próbna odprawa od jednego modelu. Niczego nie zapisuje - kokpit dalej pokazuje dotychczasową. */
export async function POST(req: NextRequest) {
  const { kto, odmowa } = await tylkoWlasciciel(req)
  if (odmowa) return odmowa
  const wariant = await wariantZ(req)
  if (!wariant) return ZLY()
  try {
    const obraz = await obrazTeraz(kto.rola, new Date())
    const start = Date.now()
    return NextResponse.json({ ...(await ulozOdprawe(obraz, wariant, true)), czasMs: Date.now() - start })
  } catch (e) {
    console.error('[asystent] porównanie:', e)
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}

/** Wybór modelu do kolejnych odpraw. */
export async function PUT(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req)
  if (odmowa) return odmowa
  const wariant = await wariantZ(req)
  if (!wariant) return ZLY()
  await ustawieniaAsystentaRef().set({ odprawa: wariant }, { merge: true })
  return NextResponse.json({ wariant })
}
