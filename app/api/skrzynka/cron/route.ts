import { NextResponse, type NextRequest } from 'next/server'
import { porannePowiadomienia } from '@/lib/nadzis/poranne'
import { poniedzialkowaOdprawa } from '@/lib/it/odprawaWysylka'
import { usunStareDzialania, usunStareSprawy, usunStareZwrotki } from '@/lib/skrzynka/dane'
import { komunikatBledu } from '@/lib/skrzynka/google'
import { dogonEtykiety, odnowObserwacje, synchronizuj } from '@/lib/skrzynka/synchronizacja'

export const runtime = 'nodejs'
export const maxDuration = 60
/** Do tej chwili mogą trwać poranne powiadomienia - zapas na wysyłkę przed limitem funkcji. */
const BUDZET_MS = 45_000

/**
 * Codziennie: obserwacja Gmaila wygasa po 7 dniach, a synchronizacja łapie
 * zgubione powiadomienia. Vercel wysyła `CRON_SECRET` jako Bearer.
 * Nieudane odnowienie nie blokuje synchronizacji, ale kończy się kodem 500
 * i wpisem w logach - inaczej push wygasłby po cichu.
 *
 * Na końcu poranne powiadomienia: po synchronizacji, żeby lista znała nocną
 * pocztę. Awaria skrzynki ich nie zatrzymuje - właśnie o niej mają powiedzieć.
 */
export async function GET(req: NextRequest) {
  const start = Date.now()
  const sekret = process.env.CRON_SECRET
  if (!sekret || req.headers.get('authorization') !== `Bearer ${sekret}`) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  }

  let obserwacja: string | null = null
  try {
    await odnowObserwacje()
  } catch (e) {
    console.error('[skrzynka] cron - odnowienie obserwacji:', e)
    obserwacja = komunikatBledu(e).error
  }

  // Dziennik działań żyje 90 dni. Błąd sprzątania nie zmienia odpowiedzi crona.
  await usunStareDzialania(Date.now()).catch((e) => console.error('[skrzynka] cron - dziennik:', e))

  await usunStareZwrotki(Date.now()).catch((e) => console.error('[skrzynka] cron - zwrotki:', e))

  await usunStareSprawy(Date.now()).catch((e) => console.error('[skrzynka] cron - sprawy sprzed 24 miesięcy:', e))

  let tresc: Record<string, unknown>
  let status = obserwacja ? 500 : 200
  try {
    const synchronizacja = await synchronizuj()
    tresc = obserwacja ? { synchronizacja, obserwacja } : { ...synchronizacja }
    await dogonEtykiety().catch((e) => console.error('[skrzynka] cron - zaległe etykiety:', e))
  } catch (e) {
    const b = komunikatBledu(e)
    status = b.status
    tresc = obserwacja ? { error: b.error, obserwacja } : { error: b.error }
  }

  const poranne = await porannePowiadomienia(new Date(), start + BUDZET_MS).catch((e) => {
    console.error('[na dziś] cron:', e)
    return { stan: 'blad' as const }
  })
  const odprawaIt = await poniedzialkowaOdprawa(new Date()).catch((e) => {
    console.error('[it] cron - odprawa:', e)
    return 'blad' as const
  })
  return NextResponse.json({ ...tresc, poranne, odprawaIt }, { status })
}
