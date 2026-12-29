import type { RepoIt } from '@/lib/it/model'
import { dziennikWdrozen } from '@/lib/it/wdrozenia'
import type { Status } from '@/lib/status/model'
import { krotkaNazwa, USLUGI, type GrupaUslug } from '@/lib/status/uslugi'

export type StanPlanety = 'dziala' | 'wolno' | 'trwa' | 'blad' | 'awaria' | 'nieznany'
export const OPISY_PLANET: Record<StanPlanety, string> = { dziala: 'działa', wolno: 'zwalnia', trwa: 'wdraża się', blad: 'błąd w testach', awaria: 'nie działa', nieznany: 'brak danych' }
export interface PlanetaCentrum {
  id: string
  nazwa: string
  grupa: GrupaUslug
  stan: StanPlanety
  /** Otwarte PR-y - księżyce. */
  pr: number
  /** Czas odpowiedzi w ms; `null` - brak świeżych pomiarów. */
  ms: number | null
}
export interface WdrozenieCentrum {
  id: string
  projekt: string
  nazwa: string
  tekst: string
  kiedy: number
}
export interface Centrum {
  planety: PlanetaCentrum[]
  wdrozenia: WdrozenieCentrum[]
  wTygodniu: number
  /** Bez tokenu GitHuba nie wiemy o wdrożeniach. */
  github: boolean
  /** Ostatnie sprawdzenie stron; `null` - brak pomiarów. */
  sprawdzono: number | null
  ogolny: Status['ogolny']
}

const ILE_WDROZEN = 12
const TYDZIEN_MS = 7 * 86_400_000

/**
 * Dane na telewizor. Ekran działa bez logowania, więc pola przepisujemy po
 * jednym: tylko to, co i tak widać na publicznym GitHubie, nigdy karty projektów.
 */
export function zlozCentrum(repozytoria: RepoIt[] | null, status: Status | null, teraz: number): Centrum {
  const nazwy = new Map(USLUGI.map((u) => [u.id, krotkaNazwa(u.id)]))
  const wszystkie = dziennikWdrozen((repozytoria ?? []).filter((r) => nazwy.has(r.nazwa)), teraz).flatMap((d) => d.wpisy)
  return {
    planety: USLUGI.map(({ id, grupa }): PlanetaCentrum => {
      const r = repozytoria?.find((x) => x.nazwa === id)
      const usluga = status?.uslugi.find((u) => u.id === id)
      const pomiar = usluga?.stan ?? 'nieznany'
      const stan = pomiar === 'awaria' ? 'awaria' : r?.testy === 'blad' ? 'blad' : r?.testy === 'trwa' ? 'trwa' : usluga?.puls?.zwalnia ? 'wolno' : pomiar === 'dziala' || r?.testy === 'ok' ? 'dziala' : 'nieznany'
      return { id, nazwa: krotkaNazwa(id), grupa, stan, pr: r?.pr.length ?? 0, ms: usluga?.puls?.ms ?? null }
    }),
    wdrozenia: wszystkie.slice(0, ILE_WDROZEN).map((w) => ({ id: w.id, projekt: w.repo, nazwa: nazwy.get(w.repo)!, tekst: w.tekst, kiedy: w.kiedy })),
    wTygodniu: wszystkie.filter((w) => w.kiedy >= teraz - TYDZIEN_MS).length,
    github: repozytoria !== null,
    sprawdzono: status?.sprawdzono ?? null,
    ogolny: status?.ogolny ?? 'nieznany',
  }
}

/** Pierwszy odczyt niczego nie ogłasza - to historia, nie nowość. */
export function noweWdrozenia(przed: WdrozenieCentrum[] | null, teraz: WdrozenieCentrum[]): WdrozenieCentrum[] {
  if (!przed) return []
  const znane = new Set(przed.map((w) => w.id))
  return teraz.filter((w) => !znane.has(w.id))
}

export function ileTemu(ms: number): string {
  const min = Math.floor(ms / 60_000)
  if (min < 1) return 'przed chwilą'
  if (min < 60) return `${min} min temu`
  if (min < 1440) return `${Math.floor(min / 60)} godz. temu`
  const dni = Math.floor(min / 1440)
  return dni === 1 ? 'wczoraj' : `${dni} dni temu`
}
