import { describe, expect, it } from 'vitest'
import type { Kohorta, SeriaKpi } from '@/types'
import { buildExecutiveInsights, buildStrategicKpis } from '@/lib/stats'

const koh = (edycja: string, rok: number, aktywni: number, przyjeci: number): Kohorta =>
  ({ id: edycja, edycja, sezon: 'jesien', rok, n_czlonkow: aktywni, avg_retention_sem: 3, max_retention_sem: 4, in_progress: false, poRoku: { przyjeci, aktywni, wspierajacy: 2 }, created_at: '' })
const koord = (nazwa: string, ...punkty: [string, number][]): SeriaKpi =>
  ({ kategoria: 'Koordynatorzy', nazwa, punkty: punkty.map(([okres, wartosc]) => ({ id: nazwa + okres, okres, wartosc })) })
const kpi = (id: string, kohorty: Kohorta[], serie: SeriaKpi[]) => buildStrategicKpis([], kohorty, serie).find((k) => k.id === id)

describe('wskaźniki strategiczne', () => {
  it('nie ma już syntetycznej oceny na 100', () => {
    expect(kpi('health', [], [])).toBeUndefined()
    expect(JSON.stringify([buildStrategicKpis([], [], []), buildExecutiveInsights([], [], [])])).not.toContain('/100')
  })

  it('następcy: projekty z co najmniej dwoma kandydatami w ostatnim roku', () => {
    const serie = [
      koord('Gala', ['2024/2025', 1], ['2025/2026', 5]),
      koord('TWE', ['2025/2026', 2]),
      // Rok do roku „nie spada”, ale następcy nie ma.
      koord('Bal', ['2024/2025', 1], ['2025/2026', 1]),
      // Bez wpisu w ostatnim roku nie wiadomo, ilu było kandydatów.
      koord('Dawny', ['2024/2025', 4]),
    ]
    const k = kpi('leadership', [], serie)!
    expect(k.value).toBe('2/3')
    expect(k.detail).toContain('2025/2026')
  })
  it('bez danych o kandydatach nie straszy brakiem następców', () => {
    expect(kpi('leadership', [], [])!.value).toBe('brak')
    expect(buildExecutiveInsights([], [], []).some((i) => i.id === 'leadership-pipeline')).toBe(false)
  })

  it('retencja po roku od wszystkich przyjętych, wspierający osobno', () => {
    const k = kpi('retention-year', [koh("J'24", 2024, 24, 38), koh("J'25", 2025, 34, 45)], [])!
    expect(k.value).toBe('76%')
    expect(k.detail).toContain('34 z 45')
    expect(k.detail).toContain('Wspierający osobno: 2')
    expect(k.trend).toBe('up')
  })
  it('poniżej progu alarmowego 60% daje priorytet, od 70% milczy', () => {
    const wniosek = (a: number) => buildExecutiveInsights([], [koh("J'25", 2025, a, 100)], []).find((i) => i.id === 'retention-year')?.priority
    expect([wniosek(59), wniosek(60), wniosek(69), wniosek(70)]).toEqual(['high', 'medium', 'medium', undefined])
  })
  it('brak pomiaru to nie zerowa retencja', () => {
    expect(kpi('retention-year', [], [])!.value).toBe('brak')
    expect(buildExecutiveInsights([], [], [])).toEqual([])
  })
})
