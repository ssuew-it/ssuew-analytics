import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import type { PozycjaNaDzis } from './lista'

const m = vi.hoisted(() => ({
  czytajUstawieniaNaDzis: vi.fn(), urzadzenia: vi.fn(), zajmijDzien: vi.fn(), zwolnijDzien: vi.fn(),
  pobierzNaDzis: vi.fn(), wyslijMailSystemowy: vi.fn(), wyslijNaTelefony: vi.fn(), odswiez: vi.fn(), czytajOdprawe: vi.fn(),
}))
vi.mock('./dane', () => ({ czytajUstawieniaNaDzis: m.czytajUstawieniaNaDzis, urzadzenia: m.urzadzenia, zajmijDzien: m.zajmijDzien, zwolnijDzien: m.zwolnijDzien }))
vi.mock('./telefon', () => ({ wyslijNaTelefony: m.wyslijNaTelefony }))
vi.mock('./zrodla', () => ({
  pobierzNaDzis: m.pobierzNaDzis,
  zapytajModuly: () => ({
    arkusz: Promise.resolve({}), planer: Promise.resolve({ wydarzenia: [] }), liczniki: Promise.resolve(null),
    ksiega: Promise.resolve(null), zadania: Promise.resolve(null), strony: Promise.resolve(null),
  }),
}))
vi.mock('@/lib/skrzynka/synchronizacja', () => ({ wyslijMailSystemowy: m.wyslijMailSystemowy }))
vi.mock('@/lib/asystent/dane', () => ({ czytajOdprawe: m.czytajOdprawe, odswiezOdpraweWTle: m.odswiez, pobierzObrazSkrzynki: vi.fn() }))
vi.mock('@/lib/asystent/pamiecDane', () => ({ tresciNotatek: async () => [] }))

import { porannePowiadomienia, probaPowiadomienia } from './poranne'

const TERAZ = new Date(Date.UTC(2026, 11, 25, 5))
const SPRAWA: PozycjaNaDzis = { id: 'a', obszar: 'orbita', pilnosc: 'dzis', tytul: 'Regulamin', link: '/orbita' }
const uruchom = () => porannePowiadomienia(TERAZ, Date.now() + 5000)

beforeEach(() => {
  Object.values(m).forEach((f) => f.mockReset())
  vi.stubEnv('SKRZYNKA_ADRES', 'https://deck.test/')
  m.czytajUstawieniaNaDzis.mockResolvedValue({ mail: true, adres: 'ktos@example.com' })
  m.urzadzenia.mockResolvedValue([{ id: 'u' }])
  m.zajmijDzien.mockResolvedValue(true)
  m.pobierzNaDzis.mockResolvedValue([SPRAWA])
  m.wyslijNaTelefony.mockResolvedValue({ wyslane: 1, nieudane: 0 })
  m.odswiez.mockResolvedValue(undefined)
  m.czytajOdprawe.mockResolvedValue({ dzien: '25.12.2026', odprawa: { podsumowanie: 'Dziś spokojnie.', zagrozenia: [], dzis: [] } })
})
afterEach(() => vi.unstubAllEnvs())

describe('porannePowiadomienia', () => {
  it('wysyła mail z dzisiejszą odprawą i powiadomienie na telefon', async () => {
    expect(await uruchom()).toEqual({ stan: 'wyslane', spraw: 1, mail: true, telefony: 1 })
    expect(m.zajmijDzien).toHaveBeenCalledWith('2026-12-25')
    const mail = m.wyslijMailSystemowy.mock.calls[0][0]
    expect(mail.do).toBe('ktos@example.com')
    expect(mail.tekst).toContain('https://deck.test/orbita')
    expect(mail.tekst).toContain('Dziś spokojnie.')
  })

  it('wczorajsza odprawa nie trafia do maila', async () => {
    m.czytajOdprawe.mockResolvedValue({ dzien: '24.12.2026', odprawa: { podsumowanie: 'Stara.', zagrozenia: [], dzis: [] } })
    await uruchom()
    expect(m.wyslijMailSystemowy.mock.calls[0][0].tekst).not.toContain('Stara.')
  })

  it('zawieszona odprawa nie wstrzymuje maila', async () => {
    m.odswiez.mockReturnValue(new Promise(() => {}))
    expect(await porannePowiadomienia(TERAZ, Date.now() + 20)).toMatchObject({ mail: true })
  })

  it('gdy nic nie czeka albo nie ma dokąd wysłać - cisza', async () => {
    m.pobierzNaDzis.mockResolvedValueOnce([])
    expect(await uruchom()).toEqual({ stan: 'cisza' })
    m.czytajUstawieniaNaDzis.mockResolvedValue({ mail: false, adres: 'ktos@example.com' })
    m.urzadzenia.mockResolvedValue([])
    expect(await uruchom()).toEqual({ stan: 'wylaczone' })
    expect(m.wyslijMailSystemowy).not.toHaveBeenCalled()
    expect(m.wyslijNaTelefony).not.toHaveBeenCalled()
  })

  it('drugi raz tego samego dnia nic nie wysyła', async () => {
    m.zajmijDzien.mockResolvedValue(false)
    expect(await uruchom()).toEqual({ stan: 'juz-wyslane' })
    expect(m.pobierzNaDzis).not.toHaveBeenCalled()
  })

  it('padnięty mail nie zatrzymuje telefonu; gdy padło wszystko, dzień jest wolny do ponowienia', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    m.wyslijMailSystemowy.mockRejectedValue(new Error('Gmail'))
    expect(await uruchom()).toEqual({ stan: 'wyslane', spraw: 1, mail: false, telefony: 1 })
    expect(m.zwolnijDzien).not.toHaveBeenCalled()
    m.wyslijNaTelefony.mockResolvedValue({ wyslane: 0, nieudane: 1 })
    expect(await uruchom()).toEqual({ stan: 'blad' })
    expect(m.zwolnijDzien).toHaveBeenCalledTimes(1)
    log.mockRestore()
  })
})

describe('probaPowiadomienia', () => {
  it('przy pustej liście wysyła przykład; bez adresu nic nie wysyła', async () => {
    m.pobierzNaDzis.mockResolvedValue([])
    expect(await probaPowiadomienia('mail', TERAZ, Date.now() + 100)).toBe(true)
    expect(m.wyslijMailSystemowy.mock.calls[0][0].tekst).toContain('To jest wiadomość próbna')
    m.czytajUstawieniaNaDzis.mockResolvedValue({ mail: false, adres: '' })
    expect(await probaPowiadomienia('mail', TERAZ, Date.now() + 100)).toBe(false)
  })
})
