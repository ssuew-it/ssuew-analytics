import { etapPusty } from './szkielet'
import type { PolaZadania } from './typy'

/**
 * Nowe zadanie z maila. Tytuł i kontekst zostają puste celowo: Orbita trafia do
 * kopii zapasowej, a treść spraw nie, więc przenosimy sam identyfikator.
 */
export const szkicZeSkrzynki = (sprawaId: string): PolaZadania => ({
  tytul: '', kontekst: '', termin: null, zrodlo: { typ: 'skrzynka', sprawaId }, etapy: [etapPusty()],
})
