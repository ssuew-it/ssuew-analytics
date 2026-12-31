import { describe, it, expect } from 'vitest'
import { buildFunnel } from '@/lib/stats'
import type { Rekrutacja, Kohorta } from '@/types'

const rekr: Rekrutacja[] = [
  { id: '1', edycja: "J'24", sezon: 'jesien', rok: 2024, zgloszenia: 40, przyjeci: 20, created_at: '' },
  { id: '2', edycja: "W'25", sezon: 'wiosna', rok: 2025, zgloszenia: 10, przyjeci: 8, created_at: '' },
]
const koh: Kohorta[] = [
  { id: '1', edycja: "J'24", sezon: 'jesien', rok: 2024, n_czlonkow: 20, avg_retention_sem: 4, max_retention_sem: 8, in_progress: false, created_at: '' },
]

describe('buildFunnel', () => {
  it('zbiorczo liczy tylko edycje z retencją - reszta wyglądałaby na samych odpadłych', () => {
    const f = buildFunnel(rekr, koh, { threshold: 1 })
    expect(f[0]).toMatchObject({ stage: 'Zgłoszenia', count: 40, pct: 100 })
    expect(f[1]).toMatchObject({ stage: 'Przyjęci', count: 20 })
    expect(f[2]).toMatchObject({ stage: 'Zostali po okresie próbnym', count: 20 })
  })
  it('liczy utrzymanych z modelu przeżycia przy progu', () => {
    const f = buildFunnel(rekr, koh, { threshold: 4 })
    // 20 * exp(-1) ≈ 7.36 → 7
    expect(f[3]).toMatchObject({ stage: 'Utrzymani po 4 sem.', count: 7 })
  })
  it('utrzymanych bierze z pomiaru, a edycji zbyt młodej na próg nie wlicza', () => {
    const zmierzone: Kohorta[] = [{ ...koh[0], survival: [100, 100, 80, 50, 40] }, { ...koh[0], id: '2', edycja: "W'25", sezon: 'wiosna', rok: 2025, n_czlonkow: 6, survival: [100, 100, 100] }]
    expect(buildFunnel(rekr, zmierzone, { threshold: 2 }).map((x) => x.count)).toEqual([50, 28, 26, 22])
    expect(buildFunnel(rekr, zmierzone, { threshold: 4 }).map((x) => x.count)).toEqual([40, 20, 20, 8])
  })
  it('edycja w okresie próbnym kończy się na przyjętych, zamiast pokazywać zero', () => {
    const swieza = [{ ...rekr[0], id: '9', edycja: "J'26", rok: 2026 }]
    expect(buildFunnel(swieza, koh, { edycja: "J'26", threshold: 2 }).map((x) => x.stage)).toEqual(['Zgłoszenia', 'Przyjęci'])
    expect(buildFunnel(swieza, [], { threshold: 2 })).toHaveLength(2)
  })
  it('filtruje do jednej edycji', () => {
    const f = buildFunnel(rekr, koh, { edycja: "W'25", threshold: 1 })
    expect(f.map((x) => x.count)).toEqual([10, 8]) // brak kohorty dla W'25
  })
})
