import { dzisWarszawa, polnocWarszawa } from '@/lib/czas'
import type { AwariaIt } from '@/lib/it/model'
import { naIso, przesunDate, type Data } from '@/lib/planer/trwanie'
import { pulsStrony, type CzasyStron, type Puls } from './puls'
import { USLUGI, type GrupaUslug } from './uslugi'

export type StanUslugi = 'dziala' | 'awaria' | 'nieznany'
export interface DzienUslugi {
  dzien: string
  /** `brak` - strażnika jeszcze nie było. */
  stan: 'dziala' | 'awaria' | 'brak'
  minuty: number
}
export interface UslugaStatusu {
  id: string
  nazwa: string
  adres: string
  grupa: GrupaUslug
  stan: StanUslugi
  /** Procent czasu od początku pomiarów. */
  dostepnosc: number
  /** `null` - brak świeżych pomiarów czasu albo strona leży. */
  puls: Puls | null
  dni: DzienUslugi[]
}
export interface Status {
  ogolny: StanUslugi
  /** Ostatni udany przebieg strażnika. */
  sprawdzono: number | null
  uslugi: UslugaStatusu[]
  historia: (AwariaIt & { nazwa: string })[]
}

/** Pierwszy dzień pracy strażnika. */
export const POCZATEK: Data = { rok: 2026, miesiac: 12, dzien: 29 }
const DNI = 60
const HISTORIA = 10
/** GitHub opóźnia zaplanowane zadania nawet o godziny; dłuższa cisza znaczy, że nikt nie sprawdza. */
const CISZA_MS = 3 * 3_600_000

const wspolne = (od: number, doKiedy: number, a: AwariaIt, teraz: number) => Math.max(0, Math.min(doKiedy, a.do ?? teraz) - Math.max(od, a.od))

export function zlozStatus(awarie: AwariaIt[], sprawdzono: number | null, teraz: number, czasy: CzasyStron | null = null): Status {
  const swiezy = sprawdzono !== null && teraz - sprawdzono < CISZA_MS
  const dzis = dzisWarszawa(new Date(teraz))
  const start = polnocWarszawa(POCZATEK)
  const dni = Array.from({ length: DNI }, (_, i) => {
    const d = przesunDate(dzis, i - DNI + 1)
    return { dzien: naIso(d), od: polnocWarszawa(d), doKiedy: Math.min(teraz, polnocWarszawa(przesunDate(d, 1))) }
  })
  const uslugi = USLUGI.map((u): UslugaStatusu => {
    const moje = awarie.filter((a) => a.projekt === u.id)
    const przestoj = moje.reduce((s, a) => s + wspolne(start, teraz, a, teraz), 0)
    const lezy = moje.some((a) => a.do === null)
    return {
      ...u,
      // Otwarta awaria jest pewna nawet wtedy, gdy strażnik zamilkł.
      stan: lezy ? 'awaria' : swiezy ? 'dziala' : 'nieznany',
      puls: lezy ? null : pulsStrony(czasy, u.id, teraz),
      dostepnosc: Math.max(0, 100 - (przestoj / Math.max(1, teraz - start)) * 100),
      dni: dni.map((d) => {
        const ms = moje.reduce((s, a) => s + wspolne(d.od, d.doKiedy, a, teraz), 0)
        return { dzien: d.dzien, stan: d.od < start ? 'brak' : ms > 0 ? 'awaria' : 'dziala', minuty: Math.round(ms / 60_000) }
      }),
    }
  })
  const nazwy = new Map(USLUGI.map((u) => [u.id, u.nazwa]))
  return {
    ogolny: uslugi.some((u) => u.stan === 'awaria') ? 'awaria' : swiezy ? 'dziala' : 'nieznany',
    sprawdzono,
    uslugi,
    historia: awarie.flatMap((a) => (nazwy.has(a.projekt) ? [{ ...a, nazwa: nazwy.get(a.projekt)! }] : [])).sort((a, b) => b.od - a.od).slice(0, HISTORIA),
  }
}

/** W dół, żeby po awarii nigdy nie było „100%”. */
export const procent = (p: number) => `${(Math.floor(p * 100) / 100).toLocaleString('pl-PL')}%`
