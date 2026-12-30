import { NextResponse, type NextRequest } from 'next/server'
import { BladAsystenta, komunikatBledu } from '@/lib/asystent/gemini'
import { obrazTeraz } from '@/lib/asystent/obraz'
import { zapytajZeSprawdzeniem } from '@/lib/asystent/sprawdzanie'
import { INSTRUKCJA_CZATU, rozmowaDlaGemini, sprawdzZapytanie } from '@/lib/asystent/czat'
import { czytajOdprawe } from '@/lib/asystent/dane'
import { czytajRozmowe, zapiszRozmowe } from '@/lib/asystent/pamiecDane'
import { dopiszPytanie, odczytajOdpowiedzCzatu, SCHEMAT_CZATU, tytulRozmowy } from '@/lib/asystent/pamiec'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'

export const runtime = 'nodejs'
/** Dwa podejścia: odpowiedź i jedna poprawka liczb, każde z zapasowym modelem. */
export const maxDuration = 120

/**
 * Czat „Zapytaj D.E.C.K.”. Rozmowa żyje w bazie: pytanie zapisujemy przed
 * wołaniem Gemini, żeby nie zginęło, gdy model zawiedzie - wtedy przeglądarka
 * ponawia z `ponow: true` i pytanie się nie dubluje.
 */
export async function POST(req: NextRequest) {
  const { kto, odmowa } = await tylkoWlasciciel(req)
  if (odmowa) return odmowa

  const z = sprawdzZapytanie(await req.json().catch(() => null))
  if (!z) return NextResponse.json({ error: 'Puste albo niepoprawne pytanie' }, { status: 400 })

  const teraz = Date.now()
  const rozmowa = z.rozmowaId ? await czytajRozmowe(z.rozmowaId) : null
  if (z.rozmowaId && !rozmowa) return NextResponse.json({ error: 'Nie ma takiej rozmowy' }, { status: 404 })

  const wiadomosci = dopiszPytanie(rozmowa?.wiadomosci ?? [], z.pytanie, teraz, z.ponow)
  if (!wiadomosci) {
    return NextResponse.json({ error: 'Ta rozmowa jest pełna - zacznij nową.', rozmowaId: z.rozmowaId }, { status: 409 })
  }
  const naglowek = { tytul: rozmowa?.tytul ?? tytulRozmowy(z.pytanie), utworzono: rozmowa?.utworzono ?? teraz }
  const rozmowaId = await zapiszRozmowe({ ...naglowek, zmieniono: teraz, wiadomosci }, z.rozmowaId ?? undefined)

  try {
    const [k, zapisana] = await Promise.all([obrazTeraz(kto.rola, new Date(teraz)), czytajOdprawe().catch(() => null)])
    const { tekst, niepewne } = await zapytajZeSprawdzeniem({
      instrukcja: INSTRUKCJA_CZATU,
      wiadomosci: rozmowaDlaGemini(k, wiadomosci, zapisana?.odprawa ?? null),
      schemat: SCHEMAT_CZATU,
      sprawdz: (x) => odczytajOdpowiedzCzatu(JSON.stringify(x)) !== null,
    })
    const wynik = odczytajOdpowiedzCzatu(tekst)
    if (!wynik) throw new BladAsystenta('format', 'Odpowiedź czatu niezgodna ze schematem')

    const kiedy = Date.now()
    await zapiszRozmowe(
      { ...naglowek, zmieniono: kiedy, wiadomosci: [...wiadomosci, { rola: 'deck', tresc: wynik.odpowiedz, kiedy, ...(niepewne.length && { niepewne }) }] },
      rozmowaId,
    )
    return NextResponse.json({ rozmowaId, odpowiedz: wynik.odpowiedz, propozycja: wynik.propozycja, ...(niepewne.length && { niepewne }) })
  } catch (e) {
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error, rozmowaId }, { status })
  }
}
