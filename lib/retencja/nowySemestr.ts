import { naEdycje } from '@/lib/import/komorki'
import type { Data } from '@/lib/planer/trwanie'
import { semestrySiatki } from '@/lib/semestrySiatki'
import type { Czlonek, CzlonekStatus } from '@/types'

/** Znak w siatce dla tych, którzy dalej są w Samorządzie. Pozostali nie mają czego oznaczać. */
const ZNAK: Partial<Record<CzlonekStatus, number>> = { aktywny: 1, wspierający: 2 }

export interface ZmianaOsoby {
  id: string
  aktywnosc?: number[]
  status?: CzlonekStatus
}

/** Kolumna bieżącego semestru w siatce edycji; `null` - edycja dopiero weszła i go w niej nie ma. */
function kolumna(edycja: string, dzis: Data): { i: number; semestr: string } | null {
  const e = naEdycje(edycja)
  if (!e) return null
  // Siatka sięga jeden semestr naprzód.
  const siatka = semestrySiatki(e.sezon, e.rok, dzis, 0)
  const i = siatka.length - 2
  return i < 0 ? null : { i, semestr: siatka[i].label }
}

/** Kto wciąż działa albo wspiera, a w bieżącym semestrze nie ma żadnego znaku. */
export function nieoznaczeni(czlonkowie: Czlonek[], dzis: Data): { semestr: string; osoby: Czlonek[] } {
  let semestr = ''
  const osoby = czlonkowie.filter((c) => {
    const k = kolumna(c.kohorta_edycja, dzis)
    if (!k) return false
    semestr = k.semestr
    return ZNAK[c.status] !== undefined && !c.aktywnosc[k.i]
  })
  const nr = (c: Czlonek) => { const e = naEdycje(c.kohorta_edycja)!; return e.rok * 2 + (e.sezon === 'jesien' ? 1 : 0) }
  return { semestr, osoby: osoby.sort((a, b) => nr(b) - nr(a) || a.imie_nazwisko.localeCompare(b.imie_nazwisko, 'pl')) }
}

/** Nie ma za sobą żadnego semestru po rekrutacji - jeśli teraz nie zostaje, to odpadł od razu. */
export const wOkresieProbnym = (c: Czlonek) => !c.aktywnosc.some((x) => x > 0)

/** Zostający dostają znak w bieżącym semestrze, pozostali status alumna albo „odpadł/a od razu”. */
export function zmianySemestru(osoby: Czlonek[], zostaja: Set<string>, dzis: Data): ZmianaOsoby[] {
  return osoby.flatMap((c): ZmianaOsoby[] => {
    if (!zostaja.has(c.id)) return [{ id: c.id, status: wOkresieProbnym(c) ? 'nieaktywny' : 'alumn' }]
    const k = kolumna(c.kohorta_edycja, dzis)
    const znak = ZNAK[c.status]
    if (!k || !znak) return []
    const aktywnosc = Array.from({ length: Math.max(c.aktywnosc.length, k.i + 1) }, (_, i) => (i === k.i ? znak : c.aktywnosc[i] ?? 0))
    return [{ id: c.id, aktywnosc }]
  })
}
