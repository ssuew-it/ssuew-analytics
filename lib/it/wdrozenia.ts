import { dzisWarszawa } from '@/lib/czas'
import { naIso } from '@/lib/planer/trwanie'
import type { RepoIt } from './model'

export type RodzajZmiany = 'nowe' | 'naprawa' | 'zmiana'
export interface WpisWdrozenia {
  id: string
  repo: string
  rodzaj: RodzajZmiany
  tekst: string
  obszar: string | null
  autor: string
  kiedy: number
  url: string
}

const DNI = 30
const RODZAJE: Record<string, RodzajZmiany> = { feat: 'nowe', fix: 'naprawa', perf: 'zmiana', revert: 'zmiana' }
const NIEWIDOCZNE = new Set(['docs', 'ci', 'test', 'chore', 'build', 'refactor', 'style'])

const zdanie = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Opis commita na język człowieka; `null` - zmiana, której na stronie nie widać. */
export function opisZmiany(opis: string): { rodzaj: RodzajZmiany; tekst: string; obszar: string | null } | null {
  // Scalenie tylko powtarza zmiany, które i tak są w historii osobno.
  if (/^Merge\b/.test(opis)) return null
  // „(#12)” dokleja GitHub przy scalaniu.
  const tekst = opis.replace(/\s*\(#\d+\)$/, '').trim()
  const m = /^([a-z]+)(?:\(([^)]+)\))?!?:\s*(.+)$/.exec(tekst)
  if (m && NIEWIDOCZNE.has(m[1])) return null
  if (m && RODZAJE[m[1]]) return { rodzaj: RODZAJE[m[1]], tekst: zdanie(m[3]), obszar: m[2] ?? null }
  return { rodzaj: 'zmiana', tekst: zdanie(tekst), obszar: null }
}

/** Co trafiło na strony: gałąź główna wdraża się sama, więc commit to wdrożenie. */
export function dziennikWdrozen(repozytoria: RepoIt[], teraz: number): { dzien: string; wpisy: WpisWdrozenia[] }[] {
  const wpisy = repozytoria
    .flatMap((r) => r.zmiany.flatMap((z): WpisWdrozenia[] => {
      const o = z.kiedy >= teraz - DNI * 86_400_000 ? opisZmiany(z.opis) : null
      return o ? [{ ...o, id: z.id, repo: r.nazwa, autor: z.autor, kiedy: z.kiedy, url: `${r.url}/commit/${z.id}` }] : []
    }))
    .sort((a, b) => b.kiedy - a.kiedy)
  const dni = new Map<string, WpisWdrozenia[]>()
  for (const w of wpisy) {
    const dzien = naIso(dzisWarszawa(new Date(w.kiedy)))
    dni.set(dzien, [...(dni.get(dzien) ?? []), w])
  }
  return [...dni].map(([dzien, w]) => ({ dzien, wpisy: w }))
}
