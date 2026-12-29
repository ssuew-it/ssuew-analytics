import { dniMiedzy, zIso, type Data } from '@/lib/planer/trwanie'
import { dobraData } from './daty'
import { DOKUMENTACJA } from './dokumentacja'
import { polska } from './dostepy'
import type { SprawaIt } from './model'
import { bezpiecznyLink } from './uslugi'

export const KOLUMNY = { czeka: 'Do zrobienia', robie: 'W toku', gotowe: 'Gotowe' } as const
export type StanZadania = keyof typeof KOLUMNY
export const MAKS_ZADAN = 200
export const MAKS_TYTULU = 140

export interface ZadanieIt {
  id: string
  tytul: string
  /** Nazwa repozytorium albo `null`, gdy zadanie dotyczy całego zespołu. */
  projekt: string | null
  kto: string
  /** RRRR-MM-DD */
  termin: string | null
  link: string | null
  stan: StanZadania
  przypiete: boolean
  zmiana: number
}
export type TrescZadania = Omit<ZadanieIt, 'id' | 'zmiana'>

const DZIEN_MS = 86_400_000
const DNI_GOTOWYCH = 14
const DNI_PRZYPOMNIENIA = 3

export function naZadanie(x: unknown): TrescZadania | null {
  if (!x || typeof x !== 'object') return null
  const { tytul, projekt = null, kto = '', termin = null, link = null, stan = 'czeka', przypiete = false } = x as Record<string, unknown>
  if (typeof tytul !== 'string' || !tytul.trim() || typeof kto !== 'string' || typeof przypiete !== 'boolean') return null
  if (typeof stan !== 'string' || !Object.hasOwn(KOLUMNY, stan)) return null
  if (projekt !== null && (typeof projekt !== 'string' || !Object.hasOwn(DOKUMENTACJA, projekt))) return null
  if (termin !== null && (typeof termin !== 'string' || !dobraData(termin))) return null
  const adres = typeof link === 'string' && link.trim() ? bezpiecznyLink(link) : null
  if (link !== null && link !== '' && !adres) return null
  return { tytul: tytul.trim().slice(0, MAKS_TYTULU), projekt, kto: kto.trim().slice(0, 80), termin, link: adres, stan: stan as StanZadania, przypiete }
}

/** Gotowe widać dwa tygodnie, potem robią miejsce. */
export const przedawnione = (z: ZadanieIt, teraz: number) => z.stan === 'gotowe' && teraz - z.zmiana > DNI_GOTOWYCH * DZIEN_MS

export function ulozTablice(lista: ZadanieIt[], teraz: number): Record<StanZadania, ZadanieIt[]> {
  const kolejnosc = (a: ZadanieIt, b: ZadanieIt) => Number(b.przypiete) - Number(a.przypiete) || (a.termin ?? '9').localeCompare(b.termin ?? '9') || b.zmiana - a.zmiana
  const widoczne = lista.filter((z) => !przedawnione(z, teraz)).sort(kolejnosc)
  const w = (s: StanZadania) => widoczne.filter((z) => z.stan === s)
  return { czeka: w('czeka'), robie: w('robie'), gotowe: w('gotowe') }
}

export function sprawyZadan(lista: ZadanieIt[], dzis: Data): SprawaIt[] {
  return lista.flatMap((z): SprawaIt[] => {
    const termin = z.stan !== 'gotowe' && z.termin ? zIso(z.termin) : null
    if (!termin) return []
    const za = dniMiedzy(dzis, termin) - 1
    if (za > DNI_PRZYPOMNIENIA) return []
    const kiedy = za < 0 ? `po terminie od ${polska(z.termin!)}` : za === 0 ? 'termin dzisiaj' : `termin ${polska(z.termin!)}`
    return [{ id: `zadanie:${z.id}:${z.termin}`, pilnosc: za < 0 ? 'pilne' : za === 0 ? 'dzis' : 'wkrotce', tytul: z.tytul, szczegol: z.kto ? `${kiedy} · ${z.kto}` : kiedy, url: '/it' }]
  })
}
