import { zmianaRr } from '@/lib/format'
import { naOkres, przesunOkres } from '@/lib/import/komorki'
import type { KpiMetric } from '@/types'
import { PREFIKS_KOMISJI, porownajOkresy } from './serie'

/** Od października do maja - w czerwcu i latem komisje się nie zbierają. */
export const MIESIACE_ZEBRAN = ['Październik', 'Listopad', 'Grudzień', 'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj'] as const
export const ZEBRANIE = 'Zebranie: '
export const ZARZAD = 'Zarząd: '
export const TEAM = 'Team: '
export const PRZYJECI = 'Przyjęci: '
export const CZLONKOWIE_ZIMA = 'Członkowie: po ankiecie zimowej'
export const CZLONKOWIE_LATO = 'Członkowie: po ankiecie letniej'
export const ANKIETA = 'Ankieta zimowa: odpowiedzi'

/** Poniżej tylu osób procent robi z jednego zgłoszenia „+100%”. */
const MIN_NA_PROCENT = 10

export interface KpiKomisji {
  nazwa: string
  kategoria: string
  nazwy: string[]
  okresy: string[]
  wartosc: (nazwa: string, okres: string) => KpiMetric | undefined
}

/** Surowe wiersze KPI jako komisje. Z dwóch wpisów tego samego pomiaru prawdą jest nowszy. */
export function obrazKomisji(wiersze: KpiMetric[]): KpiKomisji[] {
  const grupy = new Map<string, Map<string, KpiMetric>>()
  for (const w of wiersze) {
    if (!w.kategoria.startsWith(PREFIKS_KOMISJI)) continue
    const g = grupy.get(w.kategoria) ?? new Map<string, KpiMetric>()
    grupy.set(w.kategoria, g)
    const klucz = `${w.nazwa}|${w.okres}`
    const byl = g.get(klucz)
    if (!byl || w.created_at >= byl.created_at) g.set(klucz, w)
  }
  return [...grupy].map(([kategoria, g]) => ({
    kategoria,
    nazwa: kategoria.slice(PREFIKS_KOMISJI.length),
    nazwy: [...new Set([...g.values()].map((w) => w.nazwa))],
    okresy: [...new Set([...g.values()].map((w) => w.okres))].sort(porownajOkresy),
    wartosc: (nazwa: string, okres: string) => g.get(`${nazwa}|${okres}`),
  })).sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
}

export interface Porownanie {
  przed: number | null
  teraz: number | null
}

/** Pary (przed, teraz) dla wierszy, które mają obie liczby. */
const pary = (k: KpiKomisji, nazwy: string[], przed: string, teraz: string) =>
  nazwy.flatMap((n) => {
    const a = k.wartosc(n, przed)
    const b = k.wartosc(n, teraz)
    return a && b ? [[a.wartosc, b.wartosc] as const] : []
  })
const suma = (x: number[]) => x.reduce((a, b) => a + b, 0)

/**
 * Średnia obecność na zebraniach. Tylko miesiące obecne w obu latach:
 * w lutym 2026 zebrań nie było, a dobry luty rok wcześniej udawałby spadek.
 */
export function sredniaZebran(k: KpiKomisji, przed: string, teraz: string): Porownanie & { miesiace: number } {
  const nazwy = MIESIACE_ZEBRAN.map((m) => ZEBRANIE + m)
  const p = pary(k, nazwy, przed, teraz)
  const sr = (x: number[]) => (x.length ? Math.round((10 * suma(x)) / x.length) / 10 : null)
  if (!p.length) return { przed: null, teraz: sr(nazwy.flatMap((n) => k.wartosc(n, teraz)?.wartosc ?? [])), miesiace: 0 }
  return { przed: sr(p.map((x) => x[0])), teraz: sr(p.map((x) => x[1])), miesiace: p.length }
}

/** Suma wierszy o podanych początkach nazwy, z tych samych pozycji w obu latach. */
export function sumaWierszy(k: KpiKomisji, prefiksy: string[], przed: string, teraz: string): Porownanie {
  const p = pary(k, k.nazwy.filter((n) => prefiksy.some((x) => n.startsWith(x))), przed, teraz)
  return p.length ? { przed: suma(p.map((x) => x[0])), teraz: suma(p.map((x) => x[1])) } : { przed: null, teraz: null }
}

export function jednaWartosc(k: KpiKomisji, nazwa: string, przed: string, teraz: string): Porownanie {
  return { przed: k.wartosc(nazwa, przed)?.wartosc ?? null, teraz: k.wartosc(nazwa, teraz)?.wartosc ?? null }
}

/** Zmiana rok do roku: procent przy większych liczbach, przy małych sama różnica. */
export function opisZmiany(przed: number | null, teraz: number | null): string {
  if (przed === null || teraz === null) return ''
  if (przed === teraz) return 'bez zmian'
  if (Math.min(przed, teraz) >= MIN_NA_PROCENT) return zmianaRr(teraz / przed)
  const r = Math.round((teraz - przed) * 10) / 10
  return `${r > 0 ? '+' : ''}${String(r).replace('.', ',')}`
}

/** Lata od pierwszego z liczbami do ostatniego albo `doRoku`, bez dziur - pominięty rok też trzeba mieć gdzie wpisać. */
export function lataKomisji(komisje: KpiKomisji[], doRoku?: string): string[] {
  const znane = [...komisje.flatMap((k) => k.okresy).filter((o) => naOkres(o) === o), ...(doRoku ? [doRoku] : [])].sort(porownajOkresy)
  const lata: string[] = []
  for (let o = znane[0]; o && porownajOkresy(o, znane.at(-1)!) <= 0; o = przesunOkres(o, 1)) lata.push(o)
  return lata
}

const W_OKNIE = 3

/** Trzy sąsiednie lata z wybranym w środku, a na brzegach historii - z boku. */
export function oknoLat(lata: string[], wybrany: string): string[] {
  const od = Math.max(0, Math.min(lata.indexOf(wybrany) - 1, lata.length - W_OKNIE))
  return lata.slice(od, od + W_OKNIE)
}

/** Najbliższy wcześniejszy rok, w którym są jakieś liczby; pusty tekst - nie ma takiego. */
export function poprzedniRok(komisje: KpiKomisji[], okres: string): string {
  return komisje.flatMap((k) => k.okresy).filter((o) => porownajOkresy(o, okres) < 0).sort(porownajOkresy).at(-1) ?? ''
}

/** Komisja, która nie ma jeszcze ani jednej liczby. */
export const pustaKomisja = (nazwa: string): KpiKomisji => ({ nazwa, kategoria: PREFIKS_KOMISJI + nazwa, nazwy: [], okresy: [], wartosc: () => undefined })

/** Rok, w którym jest mniej niż taka część liczb z poprzedniego, dopiero się zaczyna. */
const ROK_ZACZETY_OD = 0.25

/** Rok do pokazania i poprzedni. Pierwsza liczba nowego roku nie może opróżnić całego porównania. */
export function ostatnieLata(komisje: KpiKomisji[]): { przed: string; teraz: string } | null {
  const lata = [...new Set(komisje.flatMap((k) => k.okresy))].sort(porownajOkresy)
  const ile = (okres: string) => suma(komisje.map((k) => k.nazwy.filter((n) => k.wartosc(n, okres)).length))
  if (lata.length > 1 && ile(lata.at(-1)!) < ROK_ZACZETY_OD * ile(lata.at(-2)!)) lata.pop()
  const teraz = lata.at(-1)
  return teraz ? { przed: lata.at(-2) ?? '', teraz } : null
}
