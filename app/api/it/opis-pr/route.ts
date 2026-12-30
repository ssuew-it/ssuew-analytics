import { NextResponse, type NextRequest } from 'next/server'
import { BladAsystenta, komunikatBledu } from '@/lib/asystent/gemini'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { DOKUMENTACJA } from '@/lib/it/dokumentacja'
import { opiszPr } from '@/lib/it/opisPrDane'

export const runtime = 'nodejs'
export const maxDuration = 60

/** „Streść zmiany” - gdy budzik jeszcze nie zdążył albo asystent był zajęty. */
export async function POST(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, 'Zespół IT jest tylko dla właściciela')
  if (odmowa) return odmowa
  const { repo, nr } = ((await req.json().catch(() => null)) ?? {}) as { repo?: unknown; nr?: unknown }
  if (typeof repo !== 'string' || !Object.hasOwn(DOKUMENTACJA, repo) || !Number.isInteger(nr) || (nr as number) < 1) {
    return NextResponse.json({ error: 'Nie ma takiego PR' }, { status: 400 })
  }
  try {
    const { zmiana, uwagi } = await opiszPr(repo, nr as number)
    return NextResponse.json({ zmiana, uwagi })
  } catch (e) {
    console.error('[it] opis PR:', e)
    if (!(e instanceof BladAsystenta)) return NextResponse.json({ error: 'GitHub nie odpowiedział - spróbuj ponownie.' }, { status: 502 })
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}
