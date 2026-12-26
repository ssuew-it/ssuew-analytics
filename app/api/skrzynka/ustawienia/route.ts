import { NextResponse, after, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { czytajStan, czytajUstawienia, skladZarzadu, wyczyscNieaktualne, zapiszUstawienia } from '@/lib/skrzynka/dane'
import { nasz, odnowObserwacje } from '@/lib/skrzynka/synchronizacja'
import { TYLKO_WLASCICIEL, type UstawieniaSkrzynki } from '@/lib/skrzynka/typy'
import { scalZwrotke, sprawdzUstawienia } from '@/lib/skrzynka/zmiana'
import { czyGotowa } from '@/lib/skrzynka/zwrotka'

export const runtime = 'nodejs'

const blad = (e: unknown) => {
  console.error('[skrzynka] ustawienia:', e)
  return NextResponse.json({ error: 'Nie udało się wczytać albo zapisać ustawień - spróbuj ponownie.' }, { status: 500 })
}

/** Stopka odpowiedzi i listy „zawsze pomijaj”. */
export async function GET(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  try {
    return NextResponse.json(await czytajUstawienia())
  } catch (e) {
    return blad(e)
  }
}

export async function PATCH(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  try {
    const body: unknown = await req.json().catch(() => null)
    // Zespół: osoby już zapisane mogą zostać, choć wypadły ze Składu - walidacja musi znać obecny Zespół.
    const zZespolem = !!body && typeof body === 'object' && 'zespol' in body
    const zPrzelacznikami = !!body && typeof body === 'object' && 'przelaczniki' in body
    const [sklad, przed, stan] = await Promise.all([
      skladZarzadu().catch(() => [] as string[]),
      zZespolem || zPrzelacznikami ? czytajUstawienia() : null,
      zPrzelacznikami ? czytajStan() : null,
    ])
    const w = sprawdzUstawienia(body, { sklad, nasz: nasz(), obecni: przed?.zespol.map((o) => o.imie) ?? [], zgodaZmian: stan?.zmiany === true, zwrotka: przed?.zwrotka })
    if ('blad' in w) return NextResponse.json({ error: w.blad }, { status: 400 })
    const { przelaczniki, klasyfikacja, zwrotka, ...reszta } = w.zmiana
    const obecne = przelaczniki || klasyfikacja || zwrotka ? await czytajUstawienia() : null
    const nowaZwrotka = zwrotka && obecne ? scalZwrotke(obecne.zwrotka, zwrotka) : null
    // Zwrotka, której nikt nie zatwierdził, nie może zostać włączona.
    const wylaczZwrotke = nowaZwrotka !== null && !czyGotowa(nowaZwrotka)
    // Przełączniki i reguły przychodzą częściowo - scalamy z obecnymi, żeby zapis nie zgubił pozostałych.
    const pelna: Partial<UstawieniaSkrzynki> = {
      ...reszta,
      ...((przelaczniki || wylaczZwrotke) && obecne
        ? { przelaczniki: { ...obecne.przelaczniki, ...przelaczniki, ...(wylaczZwrotke ? { autozwrotka: false } : {}) } }
        : {}),
      ...(nowaZwrotka ? { zwrotka: nowaZwrotka } : {}),
      ...(klasyfikacja && obecne
        ? {
            klasyfikacja: {
              ...obecne.klasyfikacja,
              ...klasyfikacja,
              nadawcy: { ...obecne.klasyfikacja.nadawcy, ...klasyfikacja.nadawcy },
              etykiety: { ...obecne.klasyfikacja.etykiety, ...klasyfikacja.etykiety },
            },
          }
        : {}),
    }
    const zapisane = await zapiszUstawienia(pelna)
    // Osoba usunięta z Zespołu: jej przekazania i przypisania `auto` znikają od razu, nie przy następnym mailu.
    if (reszta.zespol) {
      await wyczyscNieaktualne(zapisane.zespol.map((o) => o.imie)).catch((e) => console.error('[skrzynka] zespół - porządki:', e))
    }
    // Zapis etykiet potrzebuje powiadomień o ich zmianach, bez niego wystarczą nowe maile - obserwacja musi za tym nadążyć.
    if (przelaczniki && ('etykiety' in przelaczniki || 'trybProbny' in przelaczniki)) {
      after(() => odnowObserwacje().catch((e) => console.error('[skrzynka] obserwacja po zmianie przełącznika:', e)))
    }
    return NextResponse.json(zapisane)
  } catch (e) {
    return blad(e)
  }
}
