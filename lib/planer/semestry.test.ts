import { describe, it, expect, vi } from 'vitest'
import {
  biezacySemestr, idSemestru, kolejnySemestr, nazwaSemestru, miesiaceSemestru, opisSemestru, semestrMiesiaca, semestryDoWyboru, wybranySemestr,
} from '@/lib/planer/semestry'

describe('biezacySemestr', () => {
  it('północ w Warszawie, nie w UTC, zmienia semestr', () => {
    // 1 marca 00:30 w Warszawie to jeszcze 28 lutego w UTC - tak liczy serwer Vercela.
    vi.stubEnv('TZ', 'UTC')
    expect(biezacySemestr(new Date(Date.UTC(2027, 1, 28, 23, 30))).id).toBe('2026L')
    vi.unstubAllEnvs()
  })

  it('październik to zima bieżącego roku akademickiego', () => {
    expect(biezacySemestr(new Date(2026, 9, 2)).id).toBe('2026Z')
  })

  it('luty należy jeszcze do zimy z poprzedniego roku kalendarzowego', () => {
    expect(biezacySemestr(new Date(2027, 1, 15)).id).toBe('2026Z')
  })

  it('od marca lato', () => {
    expect(biezacySemestr(new Date(2027, 2, 1)).id).toBe('2026L')
  })

  it('wakacje i wrzesień należą do lata, październik zaczyna zimę', () => {
    expect(biezacySemestr(new Date(2027, 6, 15)).id).toBe('2026L')
    expect(biezacySemestr(new Date(2027, 8, 30)).id).toBe('2026L')
    expect(biezacySemestr(new Date(2027, 9, 1)).id).toBe('2027Z')
  })
})

describe('semestry', () => {
  it('składa identyfikator z roku akademickiego i typu', () => {
    expect(idSemestru(2026, 'Z')).toBe('2026Z')
    expect(idSemestru(2026, 'L')).toBe('2026L')
  })

  it('nazywa semestr po ludzku', () => {
    expect(nazwaSemestru(2026, 'Z')).toBe('Zimowy 2026/2027')
    expect(nazwaSemestru(2026, 'L')).toBe('Letni 2026/2027')
  })

  it('zimowy trwa od października do lutego następnego roku', () => {
    expect(miesiaceSemestru(2026, 'Z')).toEqual([
      { m: 10, y: 2026 }, { m: 11, y: 2026 }, { m: 12, y: 2026 },
      { m: 1, y: 2027 }, { m: 2, y: 2027 },
    ])
  })

  it('letni trwa od marca do września - razem z wakacjami', () => {
    expect(miesiaceSemestru(2026, 'L')).toEqual([3, 4, 5, 6, 7, 8, 9].map((m) => ({ m, y: 2027 })))
  })

  it('każdy miesiąc należy do dokładnie jednego semestru', () => {
    for (let m = 1; m <= 12; m++) {
      const s = semestrMiesiaca({ m, y: 2027 })
      expect(s.miesiace).toContainEqual({ m, y: 2027 })
      const obok = [kolejnySemestr(s.id, -1)!, kolejnySemestr(s.id, 1)!]
      for (const o of obok) expect(o.miesiace).not.toContainEqual({ m, y: 2027 })
    }
  })

  it('składa gotowy opis semestru', () => {
    const s = opisSemestru(2026, 'Z')
    expect(s).toMatchObject({ id: '2026Z', nazwa: 'Zimowy 2026/2027', archiwalny: false })
    expect(s.miesiace).toHaveLength(5)
  })
})

describe('wybór semestru', () => {
  const TERAZ = new Date(Date.UTC(2026, 11, 25, 12))

  it('sąsiednie semestry idą na przemian, zły identyfikator to null', () => {
    expect(kolejnySemestr('2026Z', 1)?.id).toBe('2026L')
    expect(kolejnySemestr('2026L', 1)?.id).toBe('2027Z')
    expect(kolejnySemestr('2027Z', -1)?.id).toBe('2026L')
    expect(kolejnySemestr('../x', 1)).toBeNull()
  })

  it('do wyboru od pierwszego semestru Planera do dwóch następnych po bieżącym', () => {
    expect(semestryDoWyboru(TERAZ).map((s) => s.id)).toEqual(['2026Z', '2026L', '2027Z'])
    expect(semestryDoWyboru(new Date(Date.UTC(2027, 10, 5))).map((s) => s.id)).toEqual(['2026Z', '2026L', '2027Z', '2027L', '2028Z'])
  })

  it('semestr z adresu tylko z listy, inaczej bieżący', () => {
    expect(wybranySemestr('2026L', TERAZ).id).toBe('2026L')
    expect(wybranySemestr('2035Z', TERAZ).id).toBe('2026Z')
    expect(wybranySemestr(undefined, TERAZ).id).toBe('2026Z')
  })
})
