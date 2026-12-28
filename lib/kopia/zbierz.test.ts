import { beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ lista: vi.fn(), konfig: { isConfigured: true } }))
vi.mock('@/lib/gas/client', () => ({ gasListSwieza: (t: string) => m.lista(t) }))
vi.mock('@/lib/gas/config', () => ({ get isConfigured() { return m.konfig.isConfigured } }))
import { zbierzKopie } from './zbierz'

const BAZA: Record<string, Record<string, unknown>> = {
  'ustawienia/sklad': { osoby: ['Anna'] },
  'dziennikWpisy/w1': { tresc: 'x' },
  'orbitaZadania/z1': { nazwa: 'y' },
  // Semestr 2027L nie ma własnego dokumentu - same wydarzenia.
  'semestry/2026Z': { nazwa: 'zima' },
  'semestry/2026Z/wydarzenia/a': { tytul: 'Zebranie' },
  'semestry/2026Z/obecnosc/u': { kto: 'ktoś' },
  'semestry/2027L/wydarzenia/b': { tytul: 'Gala' },
  'skrzynka/stan': { token: 'TAJNE' },
  'skrzynka/ustawienia': { stopka: 'S' },
  'naDzis/klucze': { prywatny: 'TAJNE' },
  'skrzynkaSprawy/s': { temat: 'mail studenta' },
}
const wprost = (k: string) => Object.keys(BAZA).filter((s) => s.startsWith(`${k}/`) && s.split('/').length === k.split('/').length + 1)
const db = {
  collection: (k: string) => ({
    get: async () => ({ docs: wprost(k).map((s) => ({ id: s.split('/').pop(), data: () => BAZA[s] })) }),
    listDocuments: async () => [...new Set(Object.keys(BAZA).filter((s) => s.startsWith(`${k}/`)).map((s) => s.split('/')[1]))].map((id) => ({ id })),
  }),
  doc: (s: string) => ({ get: async () => ({ data: () => BAZA[s] }) }),
} as never
const TERAZ = new Date('2026-12-28T04:00:00Z')

beforeEach(() => {
  m.konfig.isConfigured = true
  m.lista.mockReset().mockImplementation(async (t: string) => [{ id: t }])
})

it('zbiera moduły, semestry bez własnego dokumentu i arkusz', async () => {
  const k = await zbierzKopie(db, TERAZ)
  expect(Object.keys(k.dokumenty).sort()).toEqual([
    'dziennikWpisy/w1', 'orbitaZadania/z1', 'semestry/2026Z', 'semestry/2026Z/wydarzenia/a', 'semestry/2027L/wydarzenia/b', 'skrzynka/ustawienia', 'ustawienia/sklad',
  ])
  expect(k.arkusz.projekty).toEqual([{ id: 'projekty' }])
  expect(k.utworzono).toBe('2026-12-28T04:00:00.000Z')
})

it('sekrety, kody dostępu i maile nigdy nie trafiają do pliku', async () => {
  const tekst = JSON.stringify(await zbierzKopie(db, TERAZ))
  expect(tekst).not.toContain('TAJNE')
  expect(tekst).not.toContain('mail studenta')
  expect(m.lista).not.toHaveBeenCalledWith('kody')
})

it('brak arkusza albo błąd jednej zakładki przerywa kopię', async () => {
  m.lista.mockRejectedValueOnce(new Error('504'))
  await expect(zbierzKopie(db, TERAZ)).rejects.toThrow('504')
  m.konfig.isConfigured = false
  await expect(zbierzKopie(db, TERAZ)).rejects.toThrow('Arkusz')
})
