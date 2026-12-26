import { dzisWarszawa } from '@/lib/czas'
import { naIso } from '@/lib/planer/trwanie'
import { ograniczonyRuch } from './rozbicie'

const KLUCZ = 'deck-poranny-start'
let pokaz: boolean | null = null
const sluchacze = new Set<() => void>()

/**
 * Czy to pierwsze wejście tego dnia na tym urządzeniu. Odpowiedź zapamiętana
 * do końca życia strony - React pyta o nią przy każdym renderze.
 */
export function czyStart(): boolean {
  if (pokaz !== null) return pokaz
  try {
    const dzis = naIso(dzisWarszawa(new Date()))
    pokaz = !ograniczonyRuch() && window.localStorage.getItem(KLUCZ) !== dzis
    window.localStorage.setItem(KLUCZ, dzis)
  } catch {
    // Bez pamięci przeglądarki start grałby przy każdym wejściu - lepiej wcale.
    pokaz = false
  }
  return pokaz
}

export function zakonczStart(): void {
  pokaz = false
  sluchacze.forEach((f) => f())
}

export function sluchajStartu(f: () => void): () => void {
  sluchacze.add(f)
  return () => void sluchacze.delete(f)
}

/** Tylko testy: nowe wczytanie strony. */
export function nowaStrona(): void {
  pokaz = null
}
