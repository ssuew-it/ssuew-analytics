import { LIMITY, type Etap, type Zadanie } from './typy'

/** Mniej powtórzeń to przypadek, nie nawyk. */
const OD_ILU = 3
const GODZINA = 3_600_000

export interface Tempo {
  /** Mediana dni kalendarzowych. */
  dni: number
  ile: number
}

const klucz = (e: Pick<Etap, 'nazwa' | 'rodzaj'>) => `${e.rodzaj}:${e.nazwa.trim().toLocaleLowerCase('pl')}`

/**
 * Ile naprawdę trwały zamknięte etapy o tej samej nazwie i rodzaju. Etap rusza,
 * gdy zamknie się poprzedni. Zamknięte w mniej niż godzinę pomijamy - to
 * odhaczanie hurtem, nie praca.
 */
export function tempoEtapow(zadania: Zadanie[]): Map<string, Tempo> {
  const czasy = new Map<string, number[]>()
  for (const z of zadania) {
    let start = z.utworzono
    for (const e of z.etapy) {
      if (e.zamkniety === null) break
      const trwal = e.zamkniety - start
      start = e.zamkniety
      if (!e.nazwa.trim() || trwal < GODZINA) continue
      czasy.set(klucz(e), [...(czasy.get(klucz(e)) ?? []), Math.max(1, Math.round(trwal / (24 * GODZINA)))])
    }
  }
  return new Map([...czasy].filter(([, d]) => d.length >= OD_ILU).map(([k, d]) => {
    const r = d.sort((a, b) => a - b)
    const pol = Math.floor(r.length / 2)
    const mediana = r.length % 2 ? r[pol] : Math.round((r[pol - 1] + r[pol]) / 2)
    return [k, { dni: Math.min(LIMITY.dni, mediana), ile: r.length }]
  }))
}

export const tempoDla = (tempo: Map<string, Tempo>, e: Pick<Etap, 'nazwa' | 'rodzaj'>): Tempo | null => tempo.get(klucz(e)) ?? null
