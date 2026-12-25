import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

/**
 * Wierna w tym, co nas obchodzi: udany wynik zostaje pod kluczem, wyjątek nie.
 * Tak działa `unstable_cache` - i na tym opiera się obsługa awarii arkusza.
 */
const { cache, opcje, revalidateTag } = vi.hoisted(() => ({
  cache: new Map<string, unknown>(),
  opcje: [] as { revalidate?: number; tags?: string[] }[],
  revalidateTag: vi.fn(),
}))
vi.mock('next/cache', () => ({
  revalidateTag,
  unstable_cache: (fn: () => Promise<unknown>, klucz: string[], o: { revalidate?: number; tags?: string[] }) => async () => {
    opcje.push(o)
    const k = klucz.join('|')
    if (!cache.has(k)) cache.set(k, await fn())
    return cache.get(k)
  },
}))

function odpowiedz(tresc: string) {
  return { text: () => Promise.resolve(tresc) } as unknown as Response
}

describe('gasList', () => {
  beforeEach(() => {
    vi.resetModules()
    cache.clear()
    opcje.length = 0
    revalidateTag.mockReset()
    vi.stubEnv('GAS_URL', 'https://script.google.com/macros/s/abc/exec')
    vi.stubEnv('GAS_TOKEN', 'tajne')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('zwraca listę wierszy', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      odpowiedz('[{"id":"1","edycja":"J\'25","rok":2025}]'),
    ))
    const { gasList } = await import('@/lib/gas/client')
    const dane = await gasList('rekrutacje')
    expect(dane).toHaveLength(1)
    expect(dane[0].edycja).toBe("J'25")
  })

  it('dokłada token i nazwę zakładki do adresu', async () => {
    const f = vi.fn().mockResolvedValue(odpowiedz('[]'))
    vi.stubGlobal('fetch', f)
    const { gasList } = await import('@/lib/gas/client')
    await gasList('kpi_punkty')
    expect(f.mock.calls[0][0]).toContain('token=tajne')
    expect(f.mock.calls[0][0]).toContain('t=kpi')
  })

  it('koduje token w adresie, gdy zawiera znaki specjalne', async () => {
    // Token generuje Utilities.getUuid(), ale po rotacji przez zmienToken()
    // nic nie gwarantuje, ze nie trafi sie + albo &, ktore rozbilyby adres.
    vi.stubEnv('GAS_TOKEN', 'a+b&c=d')
    const f = vi.fn().mockResolvedValue(odpowiedz('[]'))
    vi.stubGlobal('fetch', f)
    const { gasList } = await import('@/lib/gas/client')
    await gasList('kpi_punkty')
    expect(f.mock.calls[0][0]).toContain('token=a%2Bb%26c%3Dd')
  })

  it('trzyma wynik 5 minut pod znacznikiem analytics', async () => {
    // Bez tego kazde wejscie w modul czekaloby 1-3 s na Apps Script.
    const f = vi.fn().mockResolvedValue(odpowiedz('[]'))
    vi.stubGlobal('fetch', f)
    const { gasList } = await import('@/lib/gas/client')
    await gasList('kohorty')
    await gasList('kohorty')
    expect(f).toHaveBeenCalledTimes(1)
    expect(opcje[0]).toEqual({ revalidate: 300, tags: ['analytics'] })
  })

  it('nie zapamiętuje błędu, choć Apps Script daje przy nim kod 200', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(odpowiedz('{"ok":false,"kod":503,"error":"Arkusz zajety"}'))
      .mockResolvedValueOnce(odpowiedz('[{"id":"1"}]'))
    vi.stubGlobal('fetch', f)
    const { gasList } = await import('@/lib/gas/client')
    await expect(gasList('kohorty')).rejects.toMatchObject({ kod: 503 })
    expect(await gasList('kohorty')).toHaveLength(1)
    // Własny cache `fetch` zapisałby tę odpowiedź mimo błędu w treści.
    expect(f.mock.calls[0][1]).toMatchObject({ cache: 'no-store' })
    expect(f.mock.calls[0][1].next).toBeUndefined()
  })

  it('kody mają osobny znacznik, a świeży odczyt omija cache', async () => {
    const f = vi.fn().mockImplementation(() => Promise.resolve(odpowiedz('[]')))
    vi.stubGlobal('fetch', f)
    const { gasList, gasListSwieza, odswiezKody } = await import('@/lib/gas/client')
    await gasList('kody')
    await gasListSwieza('kody')
    await gasListSwieza('kody')
    expect(f).toHaveBeenCalledTimes(3)
    expect(opcje).toEqual([{ revalidate: 300, tags: ['kody'] }])
    odswiezKody()
    expect(revalidateTag).toHaveBeenCalledWith('kody', { expire: 0 })
  })

  it('zamienia odpowiedź ok:false na GasError z kodem ze skryptu', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      odpowiedz('{"ok":false,"kod":403,"error":"Brak dostepu"}'),
    ))
    const { gasList, GasError } = await import('@/lib/gas/client')
    await expect(gasList('kpi_punkty')).rejects.toBeInstanceOf(GasError)
    await expect(gasList('kpi_punkty')).rejects.toMatchObject({ kod: 403 })
  })

  it('zamienia odpowiedź w HTML na czytelny błąd', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      odpowiedz('<!DOCTYPE html><html>Zaloguj się</html>'),
    ))
    const { gasList } = await import('@/lib/gas/client')
    await expect(gasList('kpi_punkty')).rejects.toMatchObject({ kod: 502 })
  })

  it('zamienia zerwane czytanie treści na GasError, a nie surowy wyjątek', async () => {
    // Połączenie urywa się już po nagłówkach, w trakcie pobierania treści.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      text: () => Promise.reject(new Error('socket hang up')),
    } as unknown as Response))
    const { gasList, GasError } = await import('@/lib/gas/client')
    await expect(gasList('kpi_punkty')).rejects.toBeInstanceOf(GasError)
    await expect(gasList('kpi_punkty')).rejects.toMatchObject({ kod: 504 })
  })

  it('zwraca pustą listę, gdy skrypt nie jest skonfigurowany', async () => {
    vi.stubEnv('GAS_URL', '')
    vi.stubEnv('GAS_TOKEN', '')
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    const { gasList } = await import('@/lib/gas/client')
    expect(await gasList('kpi_punkty')).toEqual([])
    expect(f).not.toHaveBeenCalled()
  })
})
