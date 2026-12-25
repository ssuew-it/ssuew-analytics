import { describe, it, expect, vi } from 'vitest'
import { biezacySemestr, idSemestru, nazwaSemestru, miesiaceSemestru, opisSemestru } from '@/lib/planer/semestry'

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

  it('wrzesień to już planowanie kolejnej zimy', () => {
    expect(biezacySemestr(new Date(2027, 8, 1)).id).toBe('2027Z')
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

  it('letni trwa od marca do czerwca', () => {
    expect(miesiaceSemestru(2026, 'L')).toEqual([
      { m: 3, y: 2027 }, { m: 4, y: 2027 }, { m: 5, y: 2027 }, { m: 6, y: 2027 },
    ])
  })

  it('składa gotowy opis semestru', () => {
    const s = opisSemestru(2026, 'Z')
    expect(s).toMatchObject({ id: '2026Z', nazwa: 'Zimowy 2026/2027', archiwalny: false })
    expect(s.miesiace).toHaveLength(5)
  })
})
