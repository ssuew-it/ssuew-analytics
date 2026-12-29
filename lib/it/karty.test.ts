import { beforeEach, describe, expect, it, vi } from 'vitest'
const m = vi.hoisted(() => ({ dane: undefined as unknown, set: vi.fn(), repo: vi.fn() }))
vi.mock('@/lib/firebase/admin', () => ({ zespolItRef: () => ({ get: async () => ({ data: () => m.dane }), set: m.set }) }))
vi.mock('./dane', () => ({ czytajRepozytoria: m.repo }))
import { czytajItZKartami, naKarte, zapiszKarte } from './karty'

beforeEach(() => {
  m.dane = undefined
  m.set.mockReset()
  m.repo.mockReset().mockResolvedValue([{ nazwa: '.github' }, { nazwa: 'crmp' }])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('karty projektów', () => {
  it('waliduje i przycina', () => {
    expect(naKarte({ opiekun: ' Ola ', zastepca: '', przeglad: '2026-12-29' })).toEqual({ opiekun: 'Ola', zastepca: '', przeglad: '2026-12-29', linki: [] })
    expect(naKarte({ opiekun: 'x'.repeat(200) })?.opiekun).toHaveLength(80)
    expect(naKarte({ przeglad: '2026-02-31' })).toBeNull()
    expect(naKarte({ przeglad: 'wczoraj' })).toBeNull()
    expect(naKarte(null)).toBeNull()
  })

  it('linki: tylko https, bez nazwy dostają nazwę usługi', () => {
    expect(naKarte({ linki: [{ nazwa: ' ', url: 'https://supabase.com/dashboard/project/x' }] })?.linki).toEqual([{ nazwa: 'Supabase', url: 'https://supabase.com/dashboard/project/x' }])
    expect(naKarte({ linki: [{ nazwa: 'x', url: 'javascript:alert(1)' }] })).toBeNull()
  })

  it('dokleja kartę do repozytorium; nieczytelne karty nie gaszą ekranu', async () => {
    m.dane = { crmp: { opiekun: 'Ola', zastepca: '', przeglad: null, linki: [] } }
    expect(await czytajItZKartami()).toEqual([{ nazwa: '.github' }, { nazwa: 'crmp', karta: { opiekun: 'Ola', zastepca: '', przeglad: null, linki: [] } }])
    m.dane = { crmp: { opiekun: 5, przeglad: 'zle' } }
    expect((await czytajItZKartami())[1]).toEqual({ nazwa: 'crmp' })
  })

  it('zapisuje tylko jedną kartę, bez ruszania pozostałych', async () => {
    const k = { opiekun: 'Ola', zastepca: 'Jan', przeglad: null, linki: [] }
    await zapiszKarte('.github', k)
    expect(m.set).toHaveBeenCalledWith({ '.github': k }, { merge: true })
  })
})
