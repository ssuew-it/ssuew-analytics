import { dzisWarszawa } from '@/lib/czas'
import { naIso, przesunDate } from '@/lib/planer/trwanie'
import type { PozycjaNaDzis } from './lista'

/** „Zrobione” albo „odłóż” na liście „Na dziś”. Nie zmienia nic w module, z którego pochodzi sprawa. */
export interface Decyzja {
  id: string
  rodzaj: 'zrobione' | 'odlozone'
  kiedy: number
  /** Tylko `odlozone`: „RRRR-MM-DD”, dzień powrotu na listę. */
  doDnia: string | null
}

export type Akcja = 'zrobione' | 'odloz' | 'cofnij'

const DZIEN_MS = 86_400_000
/** Po tylu dniach odhaczona, a wciąż nierozwiązana sprawa wraca - lista nie może trwale czegoś ukryć. */
const DNI_ZROBIONE = 30
const DNI_PAMIECI = 60
const MAKS_ODLOZENIA = 90
const MAKS_ID = 400

export function widoczne(pozycje: PozycjaNaDzis[], decyzje: Decyzja[], teraz: number): PozycjaNaDzis[] {
  const dzis = naIso(dzisWarszawa(new Date(teraz)))
  const ukryte = new Set(
    decyzje
      .filter((d) => (d.rodzaj === 'zrobione' ? teraz - d.kiedy < DNI_ZROBIONE * DZIEN_MS : d.doDnia !== null && dzis < d.doDnia))
      .map((d) => d.id),
  )
  return pozycje.filter((p) => !ukryte.has(p.id))
}

export function nowaDecyzja(id: string, akcja: Akcja, dni: number, teraz: number): Decyzja | null {
  if (akcja === 'cofnij') return null
  if (akcja === 'zrobione') return { id, rodzaj: 'zrobione', kiedy: teraz, doDnia: null }
  return { id, rodzaj: 'odlozone', kiedy: teraz, doDnia: naIso(przesunDate(dzisWarszawa(new Date(teraz)), dni)) }
}

/** Lista po decyzji: nowa zastępuje poprzednią, `null` ją cofa, stare wypadają. */
export function zbieramDecyzje(stare: Decyzja[], id: string, nowa: Decyzja | null, teraz: number): Decyzja[] {
  const reszta = stare.filter((d) => d.id !== id && (teraz - d.kiedy < DNI_PAMIECI * DZIEN_MS || (d.doDnia ?? '') > naIso(dzisWarszawa(new Date(teraz)))))
  return nowa ? [...reszta, nowa] : reszta
}

export function sprawdzDecyzje(x: unknown): { id: string; akcja: Akcja; dni: number } | null {
  if (typeof x !== 'object' || x === null) return null
  const { id, akcja, dni } = x as Record<string, unknown>
  if (typeof id !== 'string' || !id || id.length > MAKS_ID) return null
  if (akcja === 'zrobione' || akcja === 'cofnij') return { id, akcja, dni: 0 }
  if (akcja !== 'odloz' || typeof dni !== 'number' || !Number.isInteger(dni) || dni < 1 || dni > MAKS_ODLOZENIA) return null
  return { id, akcja, dni }
}
