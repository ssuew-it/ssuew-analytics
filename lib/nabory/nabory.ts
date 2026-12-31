import { naOkres } from '@/lib/import/komorki'
import { naIso, przesunDate, zIso, type Data } from '@/lib/planer/trwanie'
import type { FunkcjaNaboru, Nabor, StatusNaboru } from '@/types'

export const FUNKCJE: Record<FunkcjaNaboru, { nazwa: string; krotko: string; projekt: boolean; obszar: boolean }> = {
  koordynator: { nazwa: 'Koordynator', krotko: 'Koordynator', projekt: true, obszar: false },
  zarzad: { nazwa: 'Członek zarządu', krotko: 'Członek zarządu', projekt: false, obszar: true },
  zespol: { nazwa: 'Członkowie zespołów', krotko: 'Zespół', projekt: true, obszar: true },
}
export const KOLEJNOSC_FUNKCJI = Object.keys(FUNKCJE) as FunkcjaNaboru[]

export const STATUSY: Record<StatusNaboru, string> = {
  trwa: 'trwa', obsadzony: 'obsadzony', nieobsadzony: 'nieobsadzony', odwolany: 'odwołany',
}

/** Gdy w D.E.C.K. nie ma jeszcze żadnej komisji - normalnie obszary biorą się z modułu Komisje. */
export const OBSZARY_STARTOWE = ['Administracja', 'DiJK', 'Finanse', 'HR', 'KZ', 'Promocja']

export const terminy = (n: Pick<Nabor, 'terminy'>) => n.terminy.split(',').map((t) => t.trim()).filter(Boolean)
export const zTerminow = (lista: string[]) => lista.join(', ')
export const przedluzenia = (n: Pick<Nabor, 'terminy'>) => Math.max(0, terminy(n).length - 1)

export const nazwaNaboru = (n: Nabor) =>
  `${FUNKCJE[n.funkcja]?.krotko ?? n.funkcja} · ${[n.projekt, n.obszar].filter(Boolean).join(', ')}`

export const ileOkazji = (ile: number) => (ile === 0 ? 'bez przedłużeń' : ile === 1 ? 'przedłużony raz' : `przedłużony ${ile} razy`)

/** Dzień terminu jeszcze należy do naboru. */
export const poTerminie = (n: Nabor, dzis: Data) => n.status === 'trwa' && (terminy(n).at(-1) ?? '9999') < naIso(dzis)

export interface WynikNaborow {
  nabory: number
  przedluzone: number
  przedluzenia: number
}

/** Odwołany (albo wpisany przez pomyłkę) nabór zostaje w arkuszu, ale nic nie zmienia w liczbach. */
export const liczone = (lista: Nabor[]) => lista.filter((n) => n.status !== 'odwolany')

export function policzNabory(lista: Nabor[]): WynikNaborow {
  const ile = liczone(lista).map(przedluzenia)
  return { nabory: ile.length, przedluzone: ile.filter((x) => x > 0).length, przedluzenia: ile.reduce((a, b) => a + b, 0) }
}

export type WierszNaborow = WynikNaborow & { nazwa: string }

export const wgFunkcji = (lista: Nabor[]): WierszNaborow[] =>
  KOLEJNOSC_FUNKCJI.map((f) => ({ nazwa: FUNKCJE[f].nazwa, ...policzNabory(lista.filter((n) => n.funkcja === f)) }))

export const wgObszaru = (lista: Nabor[]): WierszNaborow[] =>
  [...new Set(liczone(lista).map((n) => n.obszar).filter(Boolean))]
    .map((o) => ({ nazwa: o, ...policzNabory(lista.filter((n) => n.obszar === o)) }))
    .sort((a, b) => b.przedluzenia - a.przedluzenia || a.nazwa.localeCompare(b.nazwa, 'pl'))

/**
 * Wskaźnik IV.3 Strategii 2-letniej: projekty, które w pierwszym naborze nie
 * znalazły koordynatora. Przedłużenie znaczy, że pierwszy termin nie wystarczył.
 */
export const bezKoordynatoraZaPierwszym = (lista: Nabor[]) =>
  [...new Set(liczone(lista).filter((n) => n.funkcja === 'koordynator' && (przedluzenia(n) > 0 || n.status === 'nieobsadzony')).map((n) => n.projekt))]
    .sort((a, b) => a.localeCompare(b, 'pl'))

/** `null` - nabór można zapisać. */
export function bladNaboru(n: Omit<Nabor, 'id' | 'created_at'>): string | null {
  const f = Object.hasOwn(FUNKCJE, n.funkcja) ? FUNKCJE[n.funkcja] : null
  if (!f) return 'Wybierz funkcję.'
  if (f.projekt && !n.projekt.trim()) return 'Podaj projekt.'
  if (f.obszar && !n.obszar.trim()) return 'Wybierz obszar.'
  if (naOkres(n.rok) !== n.rok) return 'Rok to rok akademicki, np. 2026/2027.'
  if (!Object.hasOwn(STATUSY, n.status)) return 'Nieznany status naboru.'
  const lista = terminy(n)
  const istnieje = (t: string) => { const d = zIso(t); return d !== null && naIso(przesunDate(d, 0)) === t }
  if (!lista.length || !lista.every(istnieje)) return 'Podaj prawidłowy termin naboru.'
  if (lista.some((t, i) => i > 0 && t <= lista[i - 1])) return 'Nowy termin musi być późniejszy niż poprzedni.'
  return null
}
