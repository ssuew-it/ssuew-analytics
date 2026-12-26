import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ ktoPyta: vi.fn(), lista: vi.fn(), zapis: vi.fn(), odswiez: vi.fn() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: () => m.ktoPyta() }))
vi.mock('@/lib/gas/client', () => ({
  gasListSwieza: m.lista, gasWrite: m.zapis, odswiezAnalytics: m.odswiez,
  GasError: class extends Error { kod: number; constructor(w: string, kod: number) { super(w); this.kod = kod } },
}))
import { GasError } from '@/lib/gas/client'
import { POST } from './route'

const wyslij = (wiersze: unknown) => POST({ json: async () => ({ wiersze }) } as never)
const kpi = (nazwa: string, wartosc: number) => ({ zbior: 'kpi', pola: { kategoria: 'SKS', nazwa, okres: '2025/2026', wartosc } })

beforeEach(() => {
  Object.values(m).forEach((f) => f.mockReset())
  m.ktoPyta.mockResolvedValue({ rola: 'owner' })
  m.lista.mockResolvedValue([{ id: 'k1', ...kpi('Maj', 10).pola, created_at: '1' }])
  m.zapis.mockResolvedValue([])
})

describe('POST /api/import', () => {
  it('bez sesji 401, zarząd 403 - i nic nie idzie do arkusza', async () => {
    m.ktoPyta.mockResolvedValueOnce(null)
    expect((await wyslij([kpi('Maj', 1)])).status).toBe(401)
    m.ktoPyta.mockResolvedValueOnce({ rola: 'board' })
    expect((await wyslij([kpi('Maj', 1)])).status).toBe(403)
    expect(m.zapis).not.toHaveBeenCalled()
  })
  it('nowe dopisuje, istniejące poprawia po id, bez zmian zostawia', async () => {
    const r = await wyslij([kpi('Maj', 12), kpi('Marzec', 7)])
    expect(await r.json()).toEqual({ dodane: 1, poprawione: 1, bezZmian: 0, przerwano: null })
    expect(m.zapis.mock.calls).toEqual([
      ['kpi_punkty', 'insert', [kpi('Marzec', 7).pola]],
      ['kpi_punkty', 'update', [{ id: 'k1', wartosc: 12 }]],
    ])
    expect(m.odswiez).toHaveBeenCalled()
    m.zapis.mockClear()
    expect(await (await wyslij([kpi('Maj', 10)])).json()).toMatchObject({ bezZmian: 1 })
    expect(m.zapis).not.toHaveBeenCalled()
  })
  it('jeden zły wiersz zatrzymuje całość', async () => {
    const r = await wyslij([kpi('Marzec', 7), kpi('Luty', -1)])
    expect(r.status).toBe(400)
    expect((await r.json()).error).toMatch(/Nic nie zapisano/)
    expect(m.zapis).not.toHaveBeenCalled()
  })
  it('awaria w połowie mówi, co się udało', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    m.zapis.mockResolvedValueOnce([]).mockRejectedValueOnce(new GasError('nie odpowiedział', 504))
    expect(await (await wyslij([kpi('Maj', 12), kpi('Marzec', 7)])).json()).toEqual({ dodane: 1, poprawione: 0, bezZmian: 0, przerwano: 'KPI: nie odpowiedział' })
    log.mockRestore()
  })
  it('nieczytelny arkusz: nie zgadujemy, co jest nowe', async () => {
    m.lista.mockRejectedValue(new GasError('zajęty', 503))
    expect((await wyslij([kpi('Maj', 1)])).status).toBe(503)
    expect(m.zapis).not.toHaveBeenCalled()
  })
  it('śmieci i nadmiar 400', async () => {
    expect((await wyslij('x')).status).toBe(400)
    expect((await wyslij(Array.from({ length: 401 }, () => kpi('Maj', 1)))).status).toBe(400)
  })
})
