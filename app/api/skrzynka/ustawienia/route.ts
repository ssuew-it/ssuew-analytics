import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { czytajUstawienia, skladZarzadu, wyczyscNieaktualne, zapiszUstawienia } from '@/lib/skrzynka/dane'
import { nasz } from '@/lib/skrzynka/synchronizacja'
import { TYLKO_WLASCICIEL, type UstawieniaSkrzynki } from '@/lib/skrzynka/typy'
import { sprawdzUstawienia } from '@/lib/skrzynka/zmiana'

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
    const [sklad, przed] = await Promise.all([skladZarzadu().catch(() => [] as string[]), zZespolem ? czytajUstawienia() : null])
    const w = sprawdzUstawienia(body, { sklad, nasz: nasz(), obecni: przed?.zespol.map((o) => o.imie) ?? [] })
    if ('blad' in w) return NextResponse.json({ error: w.blad }, { status: 400 })
    const { przelaczniki, klasyfikacja, ...reszta } = w.zmiana
    const obecne = przelaczniki || klasyfikacja ? await czytajUstawienia() : null
    // Przełączniki i reguły przychodzą częściowo - scalamy z obecnymi, żeby zapis nie zgubił pozostałych.
    const pelna: Partial<UstawieniaSkrzynki> = {
      ...reszta,
      ...(przelaczniki && obecne ? { przelaczniki: { ...obecne.przelaczniki, ...przelaczniki } } : {}),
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
    return NextResponse.json(zapisane)
  } catch (e) {
    return blad(e)
  }
}
