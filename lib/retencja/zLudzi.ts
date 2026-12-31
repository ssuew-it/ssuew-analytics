import type { Data } from '@/lib/planer/trwanie'
import { semestrySiatki } from '@/lib/semestrySiatki'
import type { Czlonek, Kohorta, Rekrutacja, Sezon } from '@/types'

/**
 * Lista krótsza niż tyle przyjętych jest dopiero wpisywana. Liczenie z niej
 * pokazałoby wszystkich jeszcze niewpisanych jako osoby, które odeszły.
 */
const MIN_POKRYCIE = 0.7
/** Póki działa więcej niż taka część rocznika, jego średnia wciąż wyraźnie rośnie. */
const W_TOKU_OD = 0.2

const AKTYWNY = 1
const WSPIERAJACY = 2
/** Kratki siatki (od 1): rok po naborze i piąty semestr działania - semestr naboru nie ma kratki. */
const KRATKA_PO_ROKU = 2
const KRATKA_PIATY_SEMESTR = 4

/**
 * Nie przeszli okresu próbnego albo zrezygnowali od razu po przyjęciu. Decyduje
 * sam status, tak samo w każdej edycji: są osobno i nie liczą się do średniej.
 */
export const odpadlOdRazu = (c: Czlonek) => c.status === 'nieaktywny'

/**
 * Ile semestrów ktoś był aktywny. Siatka zaczyna się semestr po rekrutacji,
 * więc doliczamy ten pierwszy. Wspieranie to nie aktywność.
 */
export const semestryOsoby = (c: Czlonek) => (odpadlOdRazu(c) ? 0 : 1 + c.aktywnosc.filter((x) => x === AKTYWNY).length)

/**
 * Ile semestrów po rekrutacji da się już policzyć. Bieżący dopiero wtedy, gdy
 * wszyscy działający mają w nim znak - inaczej początek semestru wyglądałby jak
 * odejście całej edycji. Zero znaczy, że trwa okres próbny.
 */
export function policzoneSemestry(osoby: Czlonek[], sezon: Sezon, rok: number, dzis: Data): number {
  // Kolumny siatki sięgają semestr naprzód - tego jeszcze nie było.
  const minelo = semestrySiatki(sezon, rok, dzis, 0).length - 1
  const czeka = osoby.some((c) => (c.status === 'aktywny' || c.status === 'wspierający') && !c.aktywnosc[minelo - 1])
  return Math.max(0, czeka ? minelo - 1 : minelo)
}

/** Przyjęci, o których jeszcze nie wiadomo, ilu zostanie: rekrutacja sprzed najwyżej semestru, bez policzonej kohorty. */
export function swiezeEdycje(rekrutacje: Rekrutacja[], kohorty: Kohorta[], dzis: Data): Rekrutacja[] {
  const policzone = new Set(kohorty.map((k) => k.edycja))
  return rekrutacje.filter((r) => !policzone.has(r.edycja) && semestrySiatki(r.sezon, r.rok, dzis, 0).length <= 2)
}

export type WynikKohorty = Required<Pick<Kohorta, 'n_czlonkow' | 'odpadli' | 'spozaListy' | 'avg_retention_sem' | 'max_retention_sem' | 'in_progress' | 'survival'>> & Pick<Kohorta, 'poRoku' | 'piatySemestr'>

/** Retencja jednej rekrutacji policzona z listy osób; `null`, gdy nikt nie został. */
export function policzKohorte(osoby: Czlonek[], sezon: Sezon, rok: number, dzis: Data, przyjeci?: number): WynikKohorty | null {
  const zostali = osoby.filter((c) => !odpadlOdRazu(c))
  if (!zostali.length) return null
  const minelo = policzoneSemestry(osoby, sezon, rok, dzis)
  const semestry = zostali.map(semestryOsoby)
  const spozaListy = Math.max(0, (przyjeci ?? 0) - osoby.length)
  const aktywni = zostali.filter((c) => c.status === 'aktywny').length
  // Od wszystkich przyjętych, jak w Strategiach: kto odpadł od razu, też był przyjęty.
  const etap = (kratka: number) => {
    if (minelo < kratka) return undefined
    const ile = (znak: number) => zostali.filter((c) => c.aktywnosc[kratka - 1] === znak).length
    return { przyjeci: osoby.length + spozaListy, aktywni: ile(AKTYWNY), wspierajacy: ile(WSPIERAJACY) }
  }
  const proc = (n: number) => Math.round((1000 * n) / zostali.length) / 10
  return {
    n_czlonkow: zostali.length,
    odpadli: osoby.length - zostali.length + spozaListy,
    spozaListy,
    avg_retention_sem: Math.round((100 * semestry.reduce((a, b) => a + b, 0)) / zostali.length) / 100,
    max_retention_sem: Math.max(...semestry),
    in_progress: aktywni / zostali.length > W_TOKU_OD,
    survival: Array.from({ length: minelo + 2 }, (_, t) => proc(semestry.filter((s) => s >= t).length)),
    poRoku: etap(KRATKA_PO_ROKU),
    piatySemestr: etap(KRATKA_PIATY_SEMESTR),
  }
}

/** „J'24” na sezon i rok; `null` - to nie edycja. */
function rozbierz(edycja: string): { sezon: Sezon; rok: number } | null {
  const m = /^([JW])'(\d\d)$/.exec(edycja)
  return m && { sezon: m[1] === 'J' ? 'jesien' : 'wiosna', rok: 2000 + Number(m[2]) }
}

/**
 * Kohorty z arkusza, w których liczby pochodzą z listy osób wszędzie tam, gdzie
 * ona jest. Przepisywane ręcznie rozjeżdżały się z nią co semestr.
 */
export function kohortyZLudzi(kohorty: Kohorta[], czlonkowie: Czlonek[], rekrutacje: Rekrutacja[], dzis: Data): Kohorta[] {
  const osoby = new Map<string, Czlonek[]>()
  for (const c of czlonkowie) osoby.set(c.kohorta_edycja, [...(osoby.get(c.kohorta_edycja) ?? []), c])

  const policzone = new Map<string, Kohorta>()
  for (const [edycja, lista] of osoby) {
    const e = rozbierz(edycja)
    const przyjeci = rekrutacje.find((r) => r.edycja === edycja)?.przyjeci
    if (!e || (przyjeci && lista.length < MIN_POKRYCIE * przyjeci)) continue
    // W okresie próbnym nie wiadomo, kto odpadnie: „0% odpadło” byłoby nieprawdą.
    if (!policzoneSemestry(lista, e.sezon, e.rok, dzis)) continue
    const wynik = policzKohorte(lista, e.sezon, e.rok, dzis, przyjeci)
    const wiersz = kohorty.find((k) => k.edycja === edycja)
    if (wynik) policzone.set(edycja, { id: wiersz?.id ?? `ludzie-${edycja}`, created_at: wiersz?.created_at ?? '', edycja, ...e, ...wynik, zLudzi: true })
  }
  const znane = new Set(kohorty.map((k) => k.edycja))
  return [...kohorty.map((k) => policzone.get(k.edycja) ?? k), ...[...policzone.values()].filter((k) => !znane.has(k.edycja))]
}
