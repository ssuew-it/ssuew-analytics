import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET as dzialania } from '@/app/api/skrzynka/dzialania/route'
import { GET as zgodnosc } from '@/app/api/skrzynka/zgodnosc/route'
import { PUSTE_POLA_SPRAWY } from '@/lib/skrzynka/domyslne'

const { ktoPyta, dane } = vi.hoisted(() => ({
  ktoPyta: vi.fn(),
  dane: { listaDzialan: vi.fn(), wszystkieSprawy: vi.fn() },
}))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: (...a: unknown[]) => ktoPyta(...a) }))
vi.mock('@/lib/skrzynka/dane', () => dane)

const BAZA = 'https://ssuew-analytics.vercel.app'
const zadanie = (sciezka: string) => ({ url: `${BAZA}${sciezka}`, nextUrl: new URL(`${BAZA}${sciezka}`) }) as never

beforeEach(() => {
  ktoPyta.mockReset().mockResolvedValue({ uid: 'u', email: 'kontakt@samorzad.ue.wroc.pl', rola: 'owner' })
  Object.values(dane).forEach((f) => f.mockReset())
})

describe('dziennik działań i zgodność', () => {
  it('bez sesji 401, zarząd 403', async () => {
    ktoPyta.mockResolvedValue(null)
    expect((await dzialania(zadanie('/api/skrzynka/dzialania'))).status).toBe(401)
    ktoPyta.mockResolvedValue({ uid: 'kod:1', email: 'Jula', rola: 'board' })
    expect((await dzialania(zadanie('/api/skrzynka/dzialania'))).status).toBe(403)
    expect((await zgodnosc(zadanie('/api/skrzynka/zgodnosc'))).status).toBe(403)
    expect(dane.listaDzialan).not.toHaveBeenCalled()
  })

  it('dziennik: filtr próbnych i kursor z adresu', async () => {
    dane.listaDzialan.mockResolvedValue({ dzialania: [], nastepna: null })
    const r = await dzialania(zadanie('/api/skrzynka/dzialania?probne=1&po=K'))
    expect(await r.json()).toEqual({ dzialania: [], nastepna: null })
    expect(dane.listaDzialan).toHaveBeenCalledWith({ tylkoProbne: true, po: 'K' })
    await dzialania(zadanie('/api/skrzynka/dzialania'))
    expect(dane.listaDzialan).toHaveBeenLastCalledWith({ tylkoProbne: false, po: null })
  })

  it('zgodność liczona ze wszystkich spraw', async () => {
    const s = {
      ...PUSTE_POLA_SPRAWY, id: 't1', temat: 'T', status: 'do-odpowiedzi', oczekujeOd: 1, nowa: false, kontakt: null, organizacja: null,
      ostatnia: { kiedy: 1, kierunek: 'oni', fragment: '' }, wiadomosci: 1, przypisana: null, kategoriaGmail: null, zmieniono: 1,
      kategoria: 'studenci', kategorieWGmailu: ['studenci'],
    }
    dane.wszystkieSprawy.mockResolvedValue([s])
    expect(await (await zgodnosc(zadanie('/api/skrzynka/zgodnosc'))).json()).toEqual({ zgodne: 1, razem: 1, rozbieznosci: [] })
  })
})
