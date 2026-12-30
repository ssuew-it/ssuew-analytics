import { NextResponse, after, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { sprawaWOrbicie } from '@/lib/orbita/dane'
import { czytajSprawe, czytajUstawienia, dodajPomijanie, skladZarzadu, zmienSprawe } from '@/lib/skrzynka/dane'
import { BladSkrzynki, komunikatBledu } from '@/lib/skrzynka/google'
import { domena } from '@/lib/skrzynka/kontakty'
import { przygotujOdpowiedz } from '@/lib/skrzynka/mime'
import { klientGmaila, nasz, pokazWGmailu, zRozlaczeniem } from '@/lib/skrzynka/synchronizacja'
import { odczytajWatekPelny } from '@/lib/skrzynka/tresc'
import { TYLKO_WLASCICIEL, type SzczegolySprawy } from '@/lib/skrzynka/typy'
import { sprawdzZmiane } from '@/lib/skrzynka/zmiana'

export const runtime = 'nodejs'

type Kontekst = { params: Promise<{ id: string }> }

/** Sprawa z bazy, wątek z Gmaila na żywo, adresat i stopka okna odpowiedzi. Otwarcie zdejmuje znacznik „nowa wiadomość”. */
export async function GET(req: NextRequest, { params }: Kontekst) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  const { id } = await params
  try {
    const s = await czytajSprawe(id)
    if (!s) return NextResponse.json({ error: 'Nie ma takiej sprawy' }, { status: 404 })
    const watek = await zRozlaczeniem(async () => (await klientGmaila()).watekPelny(id)).catch((e) => {
      // Wątek usunięty w Gmailu - sprawa zostaje widoczna, żeby dało się ją zamknąć albo pominąć.
      if (e instanceof BladSkrzynki && e.rodzaj === 'brak-watku') return null
      throw e
    })
    const [{ stopka, stopkaHtml, przelaczniki }, wOrbicie] = await Promise.all([
      czytajUstawienia(),
      // Orbita to dodatek: jej awaria nie może zamknąć dostępu do maila.
      sprawaWOrbicie(id).catch(() => false),
    ])
    const sprawa = s.nowa ? ((await zmienSprawe(id, { nowa: false })) ?? s) : s
    return NextResponse.json({
      sprawa,
      wiadomosci: watek ? odczytajWatekPelny(watek) : [],
      adresat: watek ? (przygotujOdpowiedz(watek, nasz())?.do ?? null) : null,
      stopka,
      stopkaHtml,
      asystent: przelaczniki.asystent,
      wOrbicie,
    } satisfies SzczegolySprawy)
  } catch (e) {
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}

export async function PATCH(req: NextRequest, { params }: Kontekst) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  const { id } = await params
  const z = sprawdzZmiane(await req.json().catch(() => null), await skladZarzadu().catch(() => []))
  if (!z) return NextResponse.json({ error: 'Niepoprawna zmiana' }, { status: 400 })
  try {
    const s = await czytajSprawe(id)
    if (!s) return NextResponse.json({ error: 'Nie ma takiej sprawy' }, { status: 404 })
    if (z.pomin) {
      if (!s.kontakt) return NextResponse.json({ error: 'Ta sprawa nie ma nadawcy do pominięcia.' }, { status: 400 })
      // Domena skrzynki prywatnej (gmail.com) albo studentów wyciszyłaby wszystkich - tylko organizacje.
      if (z.pomin === 'domena' && !s.organizacja) {
        return NextResponse.json({ error: 'Tej domeny nie można pominąć w całości - pomiń sam adres.' }, { status: 400 })
      }
      await dodajPomijanie(z.pomin, z.pomin === 'adres' ? s.kontakt : domena(s.kontakt))
    }
    const zmiana = {
      ...(z.pomin ? { status: 'pominieta' as const } : z.status ? { status: z.status } : {}),
      ...(z.przypisana !== undefined ? { przypisana: z.przypisana } : {}),
      ...(z.kategoria !== undefined ? { kategoria: z.kategoria } : {}),
    }
    // Sprawa mogła zniknąć między odczytem a transakcją (Rozłącz z usuwaniem danych).
    const nowa = await zmienSprawe(id, zmiana)
    // Przypisanie osoby nic w Gmailu nie znaczy - tylko status i kategoria.
    if (nowa && (zmiana.status || zmiana.kategoria)) {
      after(() => pokazWGmailu([id]).catch((e) => console.error('[skrzynka] etykiety po zmianie:', e)))
    }
    return nowa ? NextResponse.json(nowa) : NextResponse.json({ error: 'Nie ma takiej sprawy' }, { status: 404 })
  } catch (e) {
    console.error('[skrzynka] zmiana sprawy:', e)
    return NextResponse.json({ error: 'Nie udało się zapisać zmiany - spróbuj ponownie.' }, { status: 500 })
  }
}
