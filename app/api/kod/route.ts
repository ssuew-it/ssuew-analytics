import { NextResponse, after, type NextRequest } from 'next/server'
import { gasListSwieza, gasWrite, odswiezKody } from '@/lib/gas/client'
import { isConfigured } from '@/lib/gas/config'
import { rozpatrzKod } from '@/lib/auth/kody'
import { oddajProbe, policzProbe } from '@/lib/auth/limitProb'
import { podpiszSesjeKodu } from '@/lib/auth/session'

const DZIEN_S = 24 * 60 * 60
const TRZYDZIESCI_DNI_S = 30 * DZIEN_S
// Znak urządzenia nie może wygasać razem z sesją: kto nie wejdzie przez
// miesiąc, traciłby przeglądarkę, a jego kod wyglądałby na przypisany do
// obcego sprzętu. 400 dni to najdłużej, ile Chrome pozwala żyć ciasteczku.
const CZTERYSTA_DNI_S = 400 * DZIEN_S

const KOMUNIKAT = {
  nieznany: 'Taki kod nie istnieje',
  nieaktywny: 'Ten kod został wyłączony',
  'inne-urzadzenie': 'Ten kod jest już przypisany do innego urządzenia',
} as const
const ARKUSZ_MILCZY = 'Arkusz z kodami nie odpowiada - spróbuj ponownie za chwilę'

function ciasteczko(res: NextResponse, nazwa: string, wartosc: string, maxAge: number) {
  res.cookies.set(nazwa, wartosc, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  })
}

export async function POST(req: NextRequest) {
  if (!isConfigured) {
    return NextResponse.json({ error: 'Arkusz z kodami nie jest skonfigurowany' }, { status: 503 })
  }

  const { kod: wpisany } = await req.json().catch(() => ({ kod: '' }))
  if (typeof wpisany !== 'string') {
    return NextResponse.json({ error: KOMUNIKAT.nieznany }, { status: 401 })
  }

  // Równoległe zgadywanie nie czeka na pauzę niżej, dlatego próby liczymy z góry.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''
  if (!(await policzProbe(ip))) {
    return NextResponse.json({ error: 'Za dużo prób - odczekaj kwadrans' }, { status: 429 })
  }

  // Bez cache: przez pięć minut od pierwszego użycia druga osoba widziałaby
  // kod jako wolny, a wyłączony kod dalej by otwierał.
  let kody
  try {
    kody = await gasListSwieza('kody')
  } catch (e) {
    console.error('[kod] odczyt listy:', e)
    await oddajProbe(ip)
    return NextResponse.json({ error: ARKUSZ_MILCZY }, { status: 503 })
  }
  const urzadzenie = req.cookies.get('deck_device')?.value ?? null
  const wynik = rozpatrzKod(kody, wpisany, urzadzenie)

  if (!wynik.ok) {
    // Sześć cyfr to milion możliwości - bez tej pauzy dałoby się je przemielić
    // po kolei. Pół sekundy jest niezauważalne przy wpisywaniu ręką i zabójcze
    // dla zgadywania maszyną.
    await new Promise((r) => setTimeout(r, 500))
    return NextResponse.json({ error: KOMUNIKAT[wynik.powod] }, { status: 401 })
  }

  // IP w arkuszu służy tylko do wglądu, kto skąd wchodził.
  // Nie bierze udziału w wpuszczaniu - patrz komentarz w lib/auth/kody.ts.
  const wiersz = { id: wynik.kod.id, ostatnie_uzycie: new Date().toISOString() }
  if (wynik.pierwszeUzycie) {
    try {
      await gasWrite('kody', 'update', [{ ...wiersz, urzadzenie: wynik.urzadzenie, ip_pierwszy: ip }])
    } catch (e) {
      console.error('[kod] związanie urządzenia:', e)
      await oddajProbe(ip)
      const res = NextResponse.json({ error: ARKUSZ_MILCZY }, { status: 503 })
      // Przy przekroczonym czasie zapis mógł jednak dojść. Bez tego znaku
      // właściciel kodu zastałby go przypisanego do nieznanego urządzenia.
      ciasteczko(res, 'deck_device', wynik.urzadzenie, CZTERYSTA_DNI_S)
      return res
    }
    odswiezKody()
  } else {
    // Sama data wejścia nie jest warta ani czekania, ani zamykania drzwi.
    after(() => gasWrite('kody', 'update', [wiersz]).catch((e) => console.error('[kod] data wejścia:', e)))
  }
  await oddajProbe(ip)

  const res = NextResponse.json({ rola: 'board', etykieta: wynik.kod.etykieta })
  ciasteczko(
    res,
    'deck_kod',
    await podpiszSesjeKodu({ kod: wynik.kod.kod, urzadzenie: wynik.urzadzenie }),
    TRZYDZIESCI_DNI_S,
  )
  ciasteczko(res, 'deck_device', wynik.urzadzenie, CZTERYSTA_DNI_S)
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  // Identyfikator urządzenia zostaje - inaczej po wylogowaniu własny kod
  // wyglądałby jak próba wejścia z obcego sprzętu.
  res.cookies.delete('deck_kod')
  return res
}
