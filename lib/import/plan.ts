import type { Czlonek, Kohorta, KpiMetric, Projekt, Rekrutacja } from '@/types'
import { MAX_SEMESTROW } from '@/lib/semestrySiatki'
import { naEdycje, naOkres } from './komorki'
import { kluczImportu } from './rozpoznaj'
import { NAZWY_POL, POLA, ZBIORY, type Wartosc, type WierszImportu, type ZbiorImportu } from './typy'

export interface StanArkusza {
  rekrutacje: Rekrutacja[]
  kohorty: Kohorta[]
  kpi: KpiMetric[]
  projekty: Projekt[]
  czlonkowie: Czlonek[]
}

export interface Zmiana {
  pole: string
  z: Wartosc
  na: Wartosc
}

export interface PozycjaPlanu {
  wiersz: WierszImportu
  stan: 'nowy' | 'zmiana' | 'bez-zmian' | 'blad'
  id?: string
  zmiany: Zmiana[]
  blad?: string
}

const MAKS_NAZWY = 160
const STATUSY = ['aktywny', 'wspierający', 'alumn', 'zawieszone', 'nieaktywny']

/** Dlaczego wiersza nie da się zapisać; `null` - jest poprawny. */
function wada(w: WierszImportu, nowy: boolean): string | null {
  const opis = POLA[w.zbior]
  const p = w.pola
  if (w.blad) return w.blad
  if (opis.klucz.some((k) => !String(p[k] ?? '').trim())) return 'brak nazwy albo okresu'
  for (const k of opis.teksty) if (p[k] !== undefined && (typeof p[k] !== 'string' || (k !== 'problemy' && p[k].length > MAKS_NAZWY))) return `zła wartość: ${NAZWY_POL[k] ?? k}`
  for (const k of opis.liczby) {
    const v = p[k]
    if (v === undefined) continue
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return `zła liczba: ${NAZWY_POL[k] ?? k}`
    if (opis.calkowite.includes(k) && !Number.isInteger(v)) return `${NAZWY_POL[k] ?? k} to liczba całkowita, a jest ${String(v).replace('.', ',')}`
  }
  if ((w.zbior === 'rekrutacje' || w.zbior === 'kohorty') && !naEdycje(String(p.edycja))) return 'zła edycja'
  if (w.zbior === 'projekty' && !naOkres(String(p.edycja))) return 'edycja projektu to rok akademicki, np. 2025/2026'
  if (w.zbior === 'czlonkowie' && p.status !== undefined && !STATUSY.includes(String(p.status))) return 'nieznany status'
  if (p.in_progress !== undefined && typeof p.in_progress !== 'boolean') return 'zła wartość: w toku'
  if (p.aktywnosc !== undefined && !(Array.isArray(p.aktywnosc) && p.aktywnosc.length <= MAX_SEMESTROW && p.aktywnosc.every((x) => [0, 1, 2].includes(x)))) return 'zła wartość: aktywne semestry'
  if (nowy) {
    const brak = opis.wymagane.filter((k) => p[k] === undefined)
    if (brak.length) return `brakuje: ${brak.map((k) => NAZWY_POL[k]).join(', ')}`
  }
  return null
}

const rowne = (a: unknown, b: unknown) => (Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a ?? []) === JSON.stringify(b ?? []) : a === b)

/**
 * Porównuje wiersze z arkuszem. Ta sama funkcja liczy podgląd w przeglądarce i
 * właściwy zapis na serwerze - tam na świeżych danych, więc ponowienie po
 * przerwanym zapisie niczego nie zdubluje.
 */
export function zaplanuj(wiersze: WierszImportu[], stan: StanArkusza): PozycjaPlanu[] {
  const jest = new Map<string, Record<string, unknown>>()
  for (const zbior of ZBIORY) {
    for (const x of stan[zbior] as unknown as Record<string, unknown>[]) {
      const k = kluczImportu({ zbior, pola: x as Record<string, Wartosc> })
      const byl = jest.get(k)
      // Zdublowany pomiar: moduły pokazują nowszy, więc jego poprawiamy.
      if (!byl || String(x.created_at ?? '') >= String(byl.created_at ?? '')) jest.set(k, x)
    }
  }
  return wiersze.map((wiersz) => {
    const byl = jest.get(kluczImportu(wiersz))
    const blad = wada(wiersz, !byl)
    if (blad) return { wiersz, stan: 'blad', zmiany: [], blad }
    const klucz = POLA[wiersz.zbior].klucz
    const zmiany = Object.entries(wiersz.pola)
      .filter(([pole]) => !klucz.includes(pole))
      .map(([pole, na]): Zmiana => ({ pole, z: (byl?.[pole] ?? '') as Wartosc, na }))
      .filter((x) => !byl || !rowne(x.z, x.na))
    const razem = !byl ? wiersz.pola : { ...byl, ...wiersz.pola }
    if (wiersz.zbior === 'rekrutacje' && Number(razem.przyjeci) > Number(razem.zgloszenia)) return { wiersz, stan: 'blad', zmiany: [], blad: 'przyjętych więcej niż zgłoszeń' }
    if (!byl) return { wiersz, stan: 'nowy', zmiany }
    return { wiersz, stan: zmiany.length ? 'zmiana' : 'bez-zmian', id: String(byl.id), zmiany }
  })
}

const DOZWOLONE = (z: ZbiorImportu) => new Set([...POLA[z].teksty, ...POLA[z].liczby, ...(z === 'kohorty' ? ['in_progress'] : []), ...(z === 'czlonkowie' ? ['aktywnosc'] : [])])

/** Treść żądania z przeglądarki: nieznane zbiory i pola odpadają. */
export function zZadania(x: unknown): WierszImportu[] | null {
  if (!Array.isArray(x)) return null
  const wynik: WierszImportu[] = []
  for (const w of x) {
    const zbior = w?.zbior as ZbiorImportu
    if (!ZBIORY.includes(zbior) || !w.pola || typeof w.pola !== 'object') return null
    const ok = DOZWOLONE(zbior)
    wynik.push({ zbior, pola: Object.fromEntries(Object.entries(w.pola as Record<string, Wartosc>).filter(([k]) => ok.has(k))) })
  }
  return wynik
}
