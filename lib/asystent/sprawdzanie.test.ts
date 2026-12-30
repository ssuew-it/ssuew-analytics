import { beforeEach, describe, expect, it, vi } from 'vitest'
import { zapytajZeSprawdzeniem } from './sprawdzanie'

const zapytajModel = vi.hoisted(() => vi.fn())
vi.mock('./model', () => ({ zapytajModel }))

const PYTANIE = { instrukcja: 'Odpowiadaj.', wiadomosci: [{ rola: 'user' as const, tekst: '{"kpi":28,"bylo":47}' }] }
const odp = (odpowiedz: string) => ({ tekst: JSON.stringify({ odpowiedz }), model: 'm' })
beforeEach(() => zapytajModel.mockReset())

describe('zapytajZeSprawdzeniem', () => {
  it('liczby się zgadzają - jedno pytanie, nic niepewnego', async () => {
    zapytajModel.mockResolvedValue(odp('Z 47 na 28.'))
    expect(await zapytajZeSprawdzeniem(PYTANIE)).toMatchObject({ niepewne: [], model: 'm' })
    expect(zapytajModel).toHaveBeenCalledTimes(1)
  })

  it('zmyślona liczba - model dostaje ją do poprawy', async () => {
    zapytajModel.mockResolvedValueOnce(odp('Spadek o 73%.')).mockResolvedValueOnce(odp('Z 47 na 28.'))
    const w = await zapytajZeSprawdzeniem(PYTANIE)
    expect(w.tekst).toContain('Z 47 na 28')
    expect(w.niepewne).toEqual([])
    const drugie = zapytajModel.mock.calls[1][0].wiadomosci
    expect(drugie.map((x: { rola: string }) => x.rola)).toEqual(['user', 'model', 'user'])
    expect(drugie[2].tekst).toContain('73%')
  })

  it('poprawka nie pomogła albo zawiodła - odpowiedź zostaje z ostrzeżeniem', async () => {
    zapytajModel.mockResolvedValue(odp('Spadek o 73%.'))
    expect((await zapytajZeSprawdzeniem(PYTANIE)).niepewne).toEqual(['73%'])
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    zapytajModel.mockReset().mockResolvedValueOnce(odp('Spadek o 73%.')).mockRejectedValueOnce(new Error('limit'))
    expect(await zapytajZeSprawdzeniem(PYTANIE)).toMatchObject({ niepewne: ['73%'], tekst: odp('Spadek o 73%.').tekst })
  })
})
