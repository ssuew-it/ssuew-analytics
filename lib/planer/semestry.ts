import { dzisWarszawa } from '@/lib/czas'
import type { Miesiac, Semestr } from './typy'

export type TypSemestru = 'Z' | 'L'

/**
 * Identyfikator czytelny dla człowieka: `2026Z` to semestr zimowy roku
 * akademickiego 2026/2027. Dzięki temu adres `/planer?semestr=2026Z` da się
 * odczytać, a w konsoli Firebase widać, co jest czym.
 */
export function idSemestru(rokAkademicki: number, typ: TypSemestru): string {
  return `${rokAkademicki}${typ}`
}

export function nazwaSemestru(rokAkademicki: number, typ: TypSemestru): string {
  const etykieta = typ === 'Z' ? 'Zimowy' : 'Letni'
  return `${etykieta} ${rokAkademicki}/${rokAkademicki + 1}`
}

export function miesiaceSemestru(rokAkademicki: number, typ: TypSemestru): Miesiac[] {
  if (typ === 'Z') {
    return [
      { m: 10, y: rokAkademicki },
      { m: 11, y: rokAkademicki },
      { m: 12, y: rokAkademicki },
      { m: 1, y: rokAkademicki + 1 },
      { m: 2, y: rokAkademicki + 1 },
    ]
  }
  // Razem z wakacjami i wrześniem: każdy miesiąc roku należy do dokładnie
  // jednego semestru, więc żadne wydarzenie nie zostaje bez miejsca.
  return [3, 4, 5, 6, 7, 8, 9].map((m) => ({ m, y: rokAkademicki + 1 }))
}

export function opisSemestru(rokAkademicki: number, typ: TypSemestru): Semestr {
  return {
    id: idSemestru(rokAkademicki, typ),
    nazwa: nazwaSemestru(rokAkademicki, typ),
    miesiace: miesiaceSemestru(rokAkademicki, typ),
    archiwalny: false,
  }
}

/**
 * Semestr, do którego należy miesiąc. Styczeń i luty to zima z poprzedniego
 * roku kalendarzowego (rok akademicki 2026/2027 to zima `2026Z`).
 */
export function semestrMiesiaca({ m, y }: Miesiac): Semestr {
  if (m >= 10) return opisSemestru(y, 'Z')
  if (m <= 2) return opisSemestru(y - 1, 'Z')
  return opisSemestru(y - 1, 'L')
}

export function biezacySemestr(data: Date): Semestr {
  // Data z Warszawy: serwer liczy w UTC i w nocy przełomu semestru wybrałby stary.
  const { miesiac: m, rok: y } = dzisWarszawa(data)
  return semestrMiesiaca({ m, y })
}

/** Semestr przed (`-1`) albo po (`1`) podanym; `null` przy złym identyfikatorze. */
export function kolejnySemestr(id: string, kierunek: -1 | 1): Semestr | null {
  const x = /^(\d{4})([ZL])$/.exec(id)
  if (!x) return null
  const rok = Number(x[1])
  if (x[2] === 'Z') return kierunek === 1 ? opisSemestru(rok, 'L') : opisSemestru(rok - 1, 'L')
  return kierunek === 1 ? opisSemestru(rok + 1, 'Z') : opisSemestru(rok, 'Z')
}

const dwie = (n: number) => String(n).padStart(2, '0')

/** Miesiąc w adresach i trasach: „2027-03”. */
export const miesiacNaTekst = (m: Miesiac) => `${m.y}-${dwie(m.m)}`

/** Adres Planera otwartego na podanym miesiącu. */
export const adresMiesiaca = (m: Miesiac) => `/planer?semestr=${semestrMiesiaca(m).id}&miesiac=${miesiacNaTekst(m)}`

/** Od tego semestru działa Planer - wcześniejsze są puste. */
const PIERWSZY = { rok: 2026, typ: 'Z' } as const
/** O tyle semestrów naprzód można planować. */
const NAPRZOD = 2

export function semestryDoWyboru(teraz: Date): Semestr[] {
  let ostatni = biezacySemestr(teraz)
  for (let i = 0; i < NAPRZOD; i++) ostatni = kolejnySemestr(ostatni.id, 1)!
  const lista = [opisSemestru(PIERWSZY.rok, PIERWSZY.typ)]
  // Ograniczenie na wypadek zegara sprzed pierwszego semestru.
  while (lista[lista.length - 1].id !== ostatni.id && lista.length < 100) lista.push(kolejnySemestr(lista[lista.length - 1].id, 1)!)
  return lista
}

/** Semestr z adresu `/planer?semestr=2026L`; nieznany albo zbyt odległy - bieżący. */
export function wybranySemestr(id: unknown, teraz: Date): Semestr {
  return semestryDoWyboru(teraz).find((s) => s.id === id) ?? biezacySemestr(teraz)
}
