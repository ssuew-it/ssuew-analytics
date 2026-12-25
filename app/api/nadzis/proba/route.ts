import { NextResponse, type NextRequest } from 'next/server'
import { blad, cialo, trasa } from '@/lib/nadzis/http'
import { probaPowiadomienia } from '@/lib/nadzis/poranne'

export const runtime = 'nodejs'
export const maxDuration = 60
const BUDZET_MS = 40_000

/** „Wyślij próbę” - tylko na zapisany adres albo zapisane urządzenia. */
export function POST(req: NextRequest) {
  const start = Date.now()
  return trasa(req, async () => {
    const kanal = ((await cialo(req)) as { kanal?: unknown } | null)?.kanal
    if (kanal !== 'mail' && kanal !== 'telefon') return blad('Nieznany kanał', 400)
    if (await probaPowiadomienia(kanal, new Date(), start + BUDZET_MS)) return NextResponse.json({ ok: true })
    return kanal === 'mail'
      ? blad('Najpierw zapisz adres', 409)
      : blad('Powiadomienie nie doszło do żadnego urządzenia - włącz je na telefonie jeszcze raz', 409)
  })
}
