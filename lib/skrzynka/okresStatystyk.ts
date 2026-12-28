import { dzisWarszawa, polnocWarszawa } from '@/lib/czas'
import { przesunDate } from '@/lib/planer/trwanie'

/** Import obejmuje rok, dalej wstecz nie ma pełnych danych. */
export const OKRESY = [
  { dni: 30, nazwa: '30 dni' },
  { dni: 90, nazwa: '90 dni' },
  { dni: 365, nazwa: 'rok' },
] as const

export const okresStatystyk = (x: string | null | undefined): number => OKRESY.find((o) => String(o.dni) === x)?.dni ?? 90

export const poczatekOkresu = (dni: number, teraz: number): number => polnocWarszawa(przesunDate(dzisWarszawa(new Date(teraz)), 1 - dni))
