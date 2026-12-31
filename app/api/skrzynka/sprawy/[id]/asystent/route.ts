import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { BladAsystenta, komunikatBledu as komunikatAsystenta } from '@/lib/asystent/gemini'
import { zapytajModel } from '@/lib/asystent/model'
import { tresciNotatek } from '@/lib/asystent/pamiecDane'
import { INSTRUKCJE, gotowySzkic, sprawdzTryb, tekstWatku, wiadomoscAsystenta } from '@/lib/skrzynka/asystent'
import { czytajSprawe, czytajUstawienia } from '@/lib/skrzynka/dane'
import { BladSkrzynki, komunikatBledu } from '@/lib/skrzynka/google'
import { czytajWatekDlaModelu, nasz } from '@/lib/skrzynka/synchronizacja'
import { odczytajWatekPelny } from '@/lib/skrzynka/tresc'
import { TYLKO_WLASCICIEL } from '@/lib/skrzynka/typy'

export const runtime = 'nodejs'
export const maxDuration = 60

type Kontekst = { params: Promise<{ id: string }> }

/**
 * „Streść” albo „Szkic odpowiedzi”: temat, notatki i treść jednego wątku idą
 * do modelu tylko po kliknięciu (spec §2, wiersz „Asystent”). Streszczenie
 * wraca do widoku sprawy, szkic do okna odpowiedzi - nic się samo nie wysyła.
 * Treść nie trafia do bazy; w logach ląduje tylko obiekt błędu.
 */
export async function POST(req: NextRequest, { params }: Kontekst) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  const { id } = await params
  const tryb = sprawdzTryb(await req.json().catch(() => null))
  if (!tryb) return NextResponse.json({ error: 'Nieznany tryb asystenta' }, { status: 400 })
  // Przełącznik `asystent` (Skrzynka 4 §7.1) blokuje model na serwerze, nie tylko w przycisku.
  const ustawienia = await czytajUstawienia().catch(() => null)
  if (ustawienia && !ustawienia.przelaczniki.asystent) {
    return NextResponse.json({ error: 'Asystent skrzynki jest wyłączony w Ustawieniach.' }, { status: 403 })
  }
  try {
    const s = await czytajSprawe(id)
    if (!s) return NextResponse.json({ error: 'Nie ma takiej sprawy' }, { status: 404 })
    const [watek, notatki] = await Promise.all([
      czytajWatekDlaModelu(id),
      tresciNotatek().catch(() => [] as string[]),
    ])
    const tresc = tekstWatku(odczytajWatekPelny(watek), nasz())
    const { tekst } = await zapytajModel({
      instrukcja: INSTRUKCJE[tryb],
      wiadomosci: [{ rola: 'user', tekst: wiadomoscAsystenta(s.temat, tresc, notatki, s.kategoria) }],
    })
    return NextResponse.json({ tekst: tryb === 'szkic' ? gotowySzkic(tekst, tresc, notatki) : tekst.trim() })
  } catch (e) {
    if (e instanceof BladAsystenta) {
      const { status, error } = komunikatAsystenta(e)
      return NextResponse.json({ error }, { status })
    }
    if (e instanceof BladSkrzynki && e.rodzaj === 'brak-watku') {
      return NextResponse.json({ error: 'Tego wątku nie ma już w Gmailu.' }, { status: 404 })
    }
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}
