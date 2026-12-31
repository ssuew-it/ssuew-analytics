import { kolejneSemestry } from '@/lib/stats'
import type { Data } from '@/lib/planer/trwanie'
import type { Sezon } from '@/types'

/** Więcej niż 20 lat od wejścia kohorty - zabezpieczenie, nie prawdziwy limit. */
export const MAX_SEMESTROW = 40

/**
 * Kolumny siatki aktywności: od pierwszego semestru po wejściu kohorty do
 * następnego po bieżącym. `zapisane` to najdłuższa aktywność w kohorcie -
 * semestru, który ktoś już wypełnił, nie wolno schować.
 */
export function semestrySiatki(sezon: Sezon, rok: number, dzis: Data, zapisane: number) {
  // Jesień trwa od września do lutego (tak samo dzieli rok Planer).
  const nastepny = dzis.miesiac >= 9 ? { sezon: 'wiosna', rok: dzis.rok + 1 }
    : dzis.miesiac <= 2 ? { sezon: 'wiosna', rok: dzis.rok }
    : { sezon: 'jesien', rok: dzis.rok }
  const wszystkie = kolejneSemestry(sezon, rok, MAX_SEMESTROW)
  const koniec = wszystkie.findIndex((s) => s.sezon === nastepny.sezon && s.rok === nastepny.rok) + 1
  return wszystkie.slice(0, Math.max(koniec, zapisane, 1))
}
