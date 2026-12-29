import { NextResponse, type NextRequest } from 'next/server'
import { policzProbe } from '@/lib/auth/limitProb'
import { dodajZgloszenie } from '@/lib/it/zespolDane'
import { MIN_OPISU, naZgloszenie } from '@/lib/it/zgloszenia'

export const runtime = 'nodejs'

/** Na kwadrans z jednego adresu IP. Sieć uczelni jest wspólna, więc nie mniej. */
const LIMIT = 8
const MAKS_BAJTOW = 20_000

/** Publiczne: zgłoszenie problemu ze stroną bez logowania. Tylko zapisuje, niczego nie oddaje. */
export async function POST(req: NextRequest) {
  const tresc = await req.text()
  if (tresc.length > MAKS_BAJTOW) return NextResponse.json({ error: 'Za długie zgłoszenie' }, { status: 413 })
  let body: Record<string, unknown> | null = null
  try {
    body = JSON.parse(tresc)
  } catch {}
  // Pole ukryte przed ludźmi. Bot dostaje „przyjęte”, żeby nie szukał obejścia.
  if (body?.strona_www) return NextResponse.json({ ok: true })
  const z = naZgloszenie(body)
  if (!z) return NextResponse.json({ error: `Wybierz stronę i opisz problem (co najmniej ${MIN_OPISU} znaków)` }, { status: 400 })
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''
  if (!(await policzProbe(ip, Date.now(), { limit: LIMIT, rodzaj: 'zglos' }))) {
    return NextResponse.json({ error: 'Za dużo zgłoszeń naraz - spróbuj za kwadrans' }, { status: 429 })
  }
  try {
    if (await dodajZgloszenie(z, Date.now())) return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[zglos]:', e)
  }
  return NextResponse.json({ error: 'Nie udało się zapisać zgłoszenia. Napisz na kontakt@samorzad.ue.wroc.pl' }, { status: 503 })
}
