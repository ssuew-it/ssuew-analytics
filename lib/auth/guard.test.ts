import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const zweryfikujToken = vi.fn()
const odczytajSesjeKodu = vi.fn()
vi.mock('@/lib/auth/verify', () => ({ zweryfikujToken: (t: string) => zweryfikujToken(t) }))
vi.mock('@/lib/auth/session', () => ({ odczytajSesjeKodu: (t: string) => odczytajSesjeKodu(t) }))
const gasList = vi.fn()
const konfiguracja = vi.hoisted(() => ({ isConfigured: true }))
vi.mock('@/lib/gas/client', () => ({ gasList: (t: string) => gasList(t) }))
vi.mock('@/lib/gas/config', () => konfiguracja)

const wiersz = (w: object = {}) => ({
  id: 'k1', kod: '111222', etykieta: 'Jula', rola: 'board', urzadzenie: 'u-1', aktywny: true, ...w,
})

function zada(ciasteczka: Record<string, string> = {}) {
  return {
    cookies: { get: (n: string) => (ciasteczka[n] ? { value: ciasteczka[n] } : undefined) },
  } as never
}

describe('ktoPyta', () => {
  beforeEach(() => {
    vi.resetModules()
    zweryfikujToken.mockReset()
    odczytajSesjeKodu.mockReset()
    odczytajSesjeKodu.mockResolvedValue(null)
    gasList.mockReset().mockResolvedValue([wiersz()])
    konfiguracja.isConfigured = true
    vi.stubEnv('DECK_OWNER_EMAIL', 'ja@example.com')
    vi.stubEnv('DECK_BOARD_EMAILS', 'zarzad@example.com')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('zwraca null bez ciasteczka', async () => {
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada())).toBeNull()
    expect(zweryfikujToken).not.toHaveBeenCalled()
  })

  it('zwraca null, gdy token jest nieważny', async () => {
    zweryfikujToken.mockResolvedValue(null)
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada({ deck_session: 'zly-token' }))).toBeNull()
  })

  it('zwraca rolę owner dla właściciela', async () => {
    zweryfikujToken.mockResolvedValue({ uid: 'u1', email: 'ja@example.com' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada({ deck_session: 'token' }))).toEqual({ uid: 'u1', email: 'ja@example.com', rola: 'owner' })
  })

  it('zwraca rolę board dla adresu zarządu', async () => {
    zweryfikujToken.mockResolvedValue({ uid: 'u2', email: 'zarzad@example.com' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada({ deck_session: 'token' }))).toEqual({ uid: 'u2', email: 'zarzad@example.com', rola: 'board' })
  })

  it('zwraca null dla ważnego tokenu spoza listy adresów', async () => {
    zweryfikujToken.mockResolvedValue({ uid: 'u9', email: 'obcy@example.com' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada({ deck_session: 'token' }))).toBeNull()
  })

  it('wpuszcza na bilet kodowy, gdy nie ma konta z hasłem', async () => {
    odczytajSesjeKodu.mockResolvedValue({ kod: '111222', urzadzenie: 'u-1', rola: 'board' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    // Podpis pod komentarzem to imię z arkusza, nigdy sam kod - on otwiera drzwi.
    expect(await ktoPyta(zada({ deck_kod: 'bilet' }))).toEqual({ uid: 'kod:111222', email: 'Jula', rola: 'board' })
  })

  it.each([
    ['usunięty z arkusza', []],
    ['wyłączony', [wiersz({ aktywny: false })]],
    ['przypisany do innego urządzenia', [wiersz({ urzadzenie: 'u-2' })]],
  ])('kończy sesję, gdy kod jest %s', async (_, lista) => {
    gasList.mockResolvedValue(lista)
    odczytajSesjeKodu.mockResolvedValue({ kod: '111222', urzadzenie: 'u-1', rola: 'board' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada({ deck_kod: 'bilet' }))).toBeNull()
  })

  it('odpięcie urządzenia w arkuszu nie wyrzuca osoby, która już jest w środku', async () => {
    gasList.mockResolvedValue([wiersz({ urzadzenie: '' })])
    odczytajSesjeKodu.mockResolvedValue({ kod: '111222', urzadzenie: 'u-1', rola: 'board' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect((await ktoPyta(zada({ deck_kod: 'bilet' })))?.rola).toBe('board')
  })

  it('awaria arkusza nie wyrzuca zarządu, a kod nie wycieka do podpisu', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    gasList.mockRejectedValue(new Error('504'))
    odczytajSesjeKodu.mockResolvedValue({ kod: '111222', urzadzenie: 'u-1', rola: 'board' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada({ deck_kod: 'bilet' }))).toEqual({ uid: 'kod:111222', email: 'Zarząd', rola: 'board' })
    log.mockRestore()
  })

  it('bez skonfigurowanego arkusza ufa samemu biletowi', async () => {
    konfiguracja.isConfigured = false
    gasList.mockResolvedValue([])
    odczytajSesjeKodu.mockResolvedValue({ kod: '111222', urzadzenie: 'u-1', rola: 'board' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect((await ktoPyta(zada({ deck_kod: 'bilet' })))?.rola).toBe('board')
  })

  it('konto z hasłem ma pierwszeństwo przed biletem kodowym', async () => {
    zweryfikujToken.mockResolvedValue({ uid: 'u1', email: 'ja@example.com' })
    odczytajSesjeKodu.mockResolvedValue({ kod: 'DECK-START', urzadzenie: 'u-1', rola: 'board' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    const kto = await ktoPyta(zada({ deck_session: 'token', deck_kod: 'bilet' }))
    expect(kto?.rola).toBe('owner')
  })

  it('spada na bilet kodowy, gdy token konta jest nieważny', async () => {
    zweryfikujToken.mockResolvedValue(null)
    odczytajSesjeKodu.mockResolvedValue({ kod: '111222', urzadzenie: 'u-1', rola: 'board' })
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect((await ktoPyta(zada({ deck_session: 'stary', deck_kod: 'bilet' })))?.rola).toBe('board')
  })

  it('odmawia, gdy bilet kodowy jest podrobiony', async () => {
    odczytajSesjeKodu.mockResolvedValue(null)
    const { ktoPyta } = await import('@/lib/auth/guard')
    expect(await ktoPyta(zada({ deck_kod: 'podrobka' }))).toBeNull()
  })

  it('ktoZCiasteczek rozpoznaje sam bilet kodu - tak wchodzi zarząd bez hasła', async () => {
    odczytajSesjeKodu.mockResolvedValue({ kod: '111222', urzadzenie: 'u-1', rola: 'board' })
    const { ktoZCiasteczek } = await import('@/lib/auth/guard')
    expect(await ktoZCiasteczek(undefined, 'bilet')).toEqual({ uid: 'kod:111222', email: 'Jula', rola: 'board' })
  })

  it('ktoZCiasteczek bez obu ciasteczek zwraca null', async () => {
    const { ktoZCiasteczek } = await import('@/lib/auth/guard')
    expect(await ktoZCiasteczek(undefined, undefined)).toBeNull()
  })
})
