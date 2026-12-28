import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ dok: undefined as Record<string, unknown> | undefined, zbierz: vi.fn(), stan: vi.fn(), dostep: vi.fn(), wyslij: vi.fn(), folder: vi.fn() }))
vi.mock('@/lib/firebase/admin', () => ({
  bazaAdmin: () => ({}),
  kopiaStanRef: () => ({
    get: async () => ({ data: () => m.dok }),
    set: async (d: object) => { m.dok = { ...m.dok, ...d } },
  }),
}))
vi.mock('./zbierz', () => ({ zbierzKopie: m.zbierz }))
vi.mock('@/lib/skrzynka/dane', () => ({ czytajStan: m.stan }))
vi.mock('@/lib/skrzynka/szyfr', () => ({ odszyfruj: (x: string) => x }))
vi.mock('@/lib/skrzynka/google', async (o) => ({ ...(await o<typeof import('@/lib/skrzynka/google')>()), odswiezDostep: m.dostep }))
vi.mock('@/lib/dysk/google', async (o) => ({ ...(await o<typeof import('@/lib/dysk/google')>()), zapiszPlikNaDysku: m.wyslij, folderNaDysku: m.folder }))
import { BladDysku } from '@/lib/dysk/google'
import { kopiaTygodniowa, zrobKopieCalosci } from './kopia'

const TERAZ = new Date('2026-12-28T04:00:00Z')
const DZIEN = 86_400_000

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  m.dok = undefined
  m.zbierz.mockReset().mockResolvedValue({ format: 1 })
  m.stan.mockReset().mockResolvedValue({ polaczona: true, dysk: true, token: 't' })
  m.dostep.mockReset().mockResolvedValue('d')
  m.folder.mockReset().mockResolvedValue({ id: 'k', link: 'https://drive/k' })
  m.wyslij.mockReset().mockResolvedValue({ id: 'f', link: 'https://drive/f' })
})

describe('kopia całości', () => {
  it('zapisuje plik z datą i zapamiętuje link, czyści stary błąd', async () => {
    m.dok = { blad: 'stary' }
    expect(await zrobKopieCalosci(TERAZ)).toEqual({ kiedy: TERAZ.getTime(), link: 'https://drive/f', folder: 'https://drive/k', blad: null })
    expect(m.wyslij).toHaveBeenCalledWith('d', 'deck-kopia-2026-12-28.json', '{"format":1}', 'k')
  })

  it('nieudana zostawia datę i link poprzedniej', async () => {
    m.dok = { kiedy: 5, link: 'stary', blad: null }
    m.wyslij.mockRejectedValue(new BladDysku('brak-zgody', 'x'))
    expect(await zrobKopieCalosci(TERAZ)).toEqual({ kiedy: 5, link: 'stary', folder: 'https://drive/k', blad: 'Połącz Dysk ponownie w Ustawieniach Skrzynki' })
    m.zbierz.mockRejectedValue(new Error('504'))
    expect((await zrobKopieCalosci(TERAZ)).blad).toBe('Nie udało się zebrać danych - spróbuj ponownie')
  })

  it('folder pamięta po identyfikatorze, nawet gdy sam plik się nie zapisał', async () => {
    m.wyslij.mockRejectedValueOnce(new BladDysku('google', 'x'))
    await zrobKopieCalosci(TERAZ)
    expect(m.folder).toHaveBeenLastCalledWith('d', 'DECK - kopie', null)
    await zrobKopieCalosci(TERAZ)
    expect(m.folder).toHaveBeenLastCalledWith('d', 'DECK - kopie', 'k')
  })

  it('bez Dysku nie czyta bazy', async () => {
    m.stan.mockResolvedValue({ polaczona: true, dysk: false, token: 't' })
    expect((await zrobKopieCalosci(TERAZ)).blad).toContain('Dysk nie jest połączony')
    expect(m.zbierz).not.toHaveBeenCalled()
  })

  it('co tydzień, a po błędzie następnego dnia', async () => {
    m.dok = { kiedy: TERAZ.getTime() - 6 * DZIEN }
    expect(await kopiaTygodniowa(TERAZ)).toBe('jeszcze-nie')
    m.dok = { kiedy: TERAZ.getTime() - 7 * DZIEN }
    m.wyslij.mockRejectedValueOnce(new BladDysku('google', 'x'))
    expect(await kopiaTygodniowa(TERAZ)).toMatchObject({ blad: expect.any(String) })
    expect(await kopiaTygodniowa(new Date(TERAZ.getTime() + DZIEN))).toMatchObject({ blad: null })
    expect(await kopiaTygodniowa(new Date(TERAZ.getTime() + 2 * DZIEN))).toBe('jeszcze-nie')
  })
})
