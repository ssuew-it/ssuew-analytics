import { dzisWarszawa } from '@/lib/czas'
import { porownajDaty, przesunDate, type Data } from '@/lib/planer/trwanie'

/** Święta o stałej dacie (`miesiac-dzien`); Wigilia jest wolna od 2025 roku. */
const STALE = new Set(['1-1', '1-6', '5-1', '5-3', '8-15', '11-1', '11-11', '12-24', '12-25', '12-26'])

/** Niedziela wielkanocna (algorytm Meeusa dla kalendarza gregoriańskiego). */
export function wielkanoc(rok: number): Data {
  const a = rok % 19
  const b = Math.floor(rok / 100)
  const c = rok % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return { rok, miesiac: Math.floor(n / 31), dzien: (n % 31) + 1 }
}

/** Dzień roboczy: bez weekendów, świąt stałych, Poniedziałku Wielkanocnego i Bożego Ciała. */
export function czyRoboczy(d: Data): boolean {
  const tydzien = new Date(Date.UTC(d.rok, d.miesiac - 1, d.dzien)).getUTCDay()
  if (tydzien === 0 || tydzien === 6 || STALE.has(`${d.miesiac}-${d.dzien}`)) return false
  const w = wielkanoc(d.rok)
  return porownajDaty(d, przesunDate(w, 1)) !== 0 && porownajDaty(d, przesunDate(w, 60)) !== 0
}

/** Ile dni roboczych minęło od dnia `od` do dnia `doChwili` (Warszawa). Ten sam dzień to 0. */
export function dniRobocze(od: number, doChwili: number): number {
  const koniec = dzisWarszawa(new Date(doChwili))
  let d = dzisWarszawa(new Date(od))
  let n = 0
  while (porownajDaty(d, koniec) < 0) {
    d = przesunDate(d, 1)
    if (czyRoboczy(d)) n++
  }
  return n
}
