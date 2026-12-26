import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DOMYSLNE_PRZELACZNIKI } from '@/lib/skrzynka/domyslne'
import type { Przelaczniki } from '@/lib/skrzynka/typy'

const { dane, g, czytajWatekDlaModelu, zapytajGemini } = vi.hoisted(() => ({
  dane: { czytajSprawe: vi.fn(), czytajStan: vi.fn(), czytajUstawienia: vi.fn(), zapiszDzialania: vi.fn() },
  g: { watekDoOdpowiedzi: vi.fn(), utworzSzkic: vi.fn(), wyslij: vi.fn() },
  czytajWatekDlaModelu: vi.fn(),
  zapytajGemini: vi.fn(),
}))
vi.mock('@/lib/skrzynka/dane', () => dane)
vi.mock('@/lib/skrzynka/wykonanie', () => ({ NADAWCA: 'Samorząd' }))
vi.mock('@/lib/skrzynka/synchronizacja', () => ({
  czytajWatekDlaModelu: (...a: unknown[]) => czytajWatekDlaModelu(...a),
  klientGmaila: async () => g,
  nasz: () => 'kontakt@samorzad.ue.wroc.pl',
  zRozlaczeniem: <T,>(f: () => Promise<T>) => f(),
}))
vi.mock('@/lib/asystent/gemini', () => ({ zapytajGemini: (...a: unknown[]) => zapytajGemini(...a) }))
vi.mock('@/lib/asystent/pamiecDane', () => ({ tresciNotatek: async () => [] }))
import { utworzSzkicWGmailu } from '@/lib/skrzynka/szkicWGmailu'

const naglowki = [{ name: 'From', value: 'Ola <ola@student.ue.wroc.pl>' }, { name: 'Subject', value: 'Legitymacja' }, { name: 'Message-ID', value: '<a@b>' }]
const watek = (labelIds: string[] = ['INBOX']) => ({ id: 't1', messages: [{ id: 'm1', internalDate: '1', labelIds, payload: { mimeType: 'text/plain', headers: naglowki } }] })
const ustaw = (p: Partial<Przelaczniki>, zmiany = true) => {
  dane.czytajUstawienia.mockResolvedValue({
    stopka: 'S', stopkaHtml: '', przelaczniki: { ...DOMYSLNE_PRZELACZNIKI, ...p },
    zespol: [{ imie: 'Anna', adresy: ['anna@samorzad.ue.wroc.pl'], obszary: ['Legitymacja'], kategorie: [] }],
  })
  dane.czytajStan.mockResolvedValue({ zmiany })
}

beforeEach(() => {
  for (const f of [...Object.values(dane), ...Object.values(g), czytajWatekDlaModelu, zapytajGemini]) f.mockReset()
  dane.czytajSprawe.mockResolvedValue({ id: 't1', temat: 'Legitymacja', kategoria: 'studenci', przypisana: null })
  dane.zapiszDzialania.mockResolvedValue(undefined)
  czytajWatekDlaModelu.mockResolvedValue(watek())
  g.watekDoOdpowiedzi.mockResolvedValue(watek())
  zapytajGemini.mockResolvedValue({ tekst: 'Dzień dobry, [do uzupełnienia]' })
})

describe('utworzSzkicWGmailu', () => {
  it('tworzy szkic w wątku z osobą z obszaru w DW i nigdy nie wysyła', async () => {
    ustaw({ trybProbny: false, szkice: true })
    expect(await utworzSzkicWGmailu('t1')).toEqual({ wynik: 'utworzono', dw: 'Anna', luki: true })
    const [mime, id] = g.utworzSzkic.mock.calls[0]
    expect(id).toBe('t1')
    expect(mime).toContain('To: ola@student.ue.wroc.pl\r\nCc: anna@samorzad.ue.wroc.pl')
    expect(g.wyslij).not.toHaveBeenCalled()
  })

  it.each([{ trybProbny: true, szkice: true }, { trybProbny: false, szkice: false }])('próbnie albo wyłączone: sam wpis w dzienniku, bez modelu (%o)', async (p) => {
    ustaw(p)
    expect(await utworzSzkicWGmailu('t1')).toEqual({ wynik: 'probnie' })
    expect(dane.zapiszDzialania).toHaveBeenCalledWith([expect.objectContaining({ rodzaj: 'szkic', wynik: 'probnie' })])
    expect(zapytajGemini).not.toHaveBeenCalled()
    expect(g.utworzSzkic).not.toHaveBeenCalled()
  })

  it('ktoś już pisze - zostawia jego szkic; brak zgody - błąd; brak sprawy - null', async () => {
    ustaw({ trybProbny: false, szkice: true })
    czytajWatekDlaModelu.mockResolvedValue(watek(['DRAFT']))
    expect(await utworzSzkicWGmailu('t1')).toEqual({ wynik: 'jest-szkic' })
    ustaw({ trybProbny: false, szkice: true }, false)
    await expect(utworzSzkicWGmailu('t1')).rejects.toMatchObject({ rodzaj: 'brak-zgody' })
    dane.czytajSprawe.mockResolvedValue(null)
    expect(await utworzSzkicWGmailu('t1')).toBeNull()
    expect(g.utworzSzkic).not.toHaveBeenCalled()
  })
})
