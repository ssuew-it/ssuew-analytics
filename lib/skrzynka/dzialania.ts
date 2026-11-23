import type { Przelaczniki, RodzajDzialania } from './typy'

/** Który przełącznik zezwala na daną zmianę w Gmailu. Archiwizacja to zdjęcie etykiety INBOX - chodzi pod etykietami. */
const PRZELACZNIK: Record<RodzajDzialania, keyof Przelaczniki> = {
  etykieta: 'etykiety',
  archiwum: 'etykiety',
  autozwrotka: 'autozwrotka',
  szkic: 'szkice',
}

/**
 * Spec Skrzynki 4 §7.1-7.2: automatyczna zmiana w Gmailu wykonuje się tylko przy
 * włączonym przełączniku akcji i wyłączonym trybie próbnym. W każdym innym
 * przypadku trafia wyłącznie do dziennika działań.
 */
export function trybDzialania(p: Przelaczniki, r: RodzajDzialania): 'wykonaj' | 'probnie' {
  return !p.trybProbny && p[PRZELACZNIK[r]] ? 'wykonaj' : 'probnie'
}
