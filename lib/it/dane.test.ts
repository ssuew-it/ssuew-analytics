import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('next/cache', () => ({ unstable_cache: (f: unknown) => f }))
import { czytajRepozytoria, itPodlaczone } from './dane'

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('GITHUB_ODCZYT', 'tajny')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
const odp = (status: number, d: unknown) => new Response(JSON.stringify(d), { status })

describe('czytajRepozytoria', () => {
  it('jedno zapytanie z tokenem w nagłówku', async () => {
    fetchMock.mockResolvedValue(odp(200, { data: { organization: { repositories: { nodes: [] } } } }))
    expect(await czytajRepozytoria()).toEqual([])
    const [adres, init] = fetchMock.mock.calls[0]
    expect(adres).toBe('https://api.github.com/graphql')
    expect(init.headers.Authorization).toBe('Bearer tajny')
    expect(init.body).toContain('ssuew-it')
  })

  it('odmowa i brak organizacji to błąd, a nie pusta lista', async () => {
    fetchMock.mockResolvedValueOnce(odp(401, { message: 'Bad credentials' }))
    await expect(czytajRepozytoria()).rejects.toThrow('401')
    fetchMock.mockResolvedValueOnce(odp(200, { data: { organization: null }, errors: [{ message: 'FORBIDDEN' }] }))
    await expect(czytajRepozytoria()).rejects.toThrow('FORBIDDEN')
  })

  it('bez tokenu moduł jest niepodłączony', async () => {
    vi.stubEnv('GITHUB_ODCZYT', '')
    expect(itPodlaczone()).toBe(false)
    await expect(czytajRepozytoria()).rejects.toThrow('GITHUB_ODCZYT')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
