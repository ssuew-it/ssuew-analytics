import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const T = '2025/2026'
const stan = vi.hoisted(() => ({ rola: 'owner', dodaj: vi.fn(), popraw: vi.fn() }))
const w = (kategoria: string, nazwa: string, okres: string, wartosc: number) => ({ id: `${kategoria}|${nazwa}|${okres}`, kategoria, nazwa, okres, wartosc, created_at: '2026' })
vi.mock('@/lib/auth/useAuth', () => ({ useAuth: () => ({ rola: stan.rola, laduje: false }) }))
const kpiMetrics = [
  w('Komisja HR', 'Zebranie: Maj', '2024/2025', 12), w('Komisja HR', 'Zebranie: Maj', T, 15),
  w('Komisja Promocja', 'Zebranie: Maj', T, 14), w('Komisja Promocja', 'Team: Bal', T, 8),
]
vi.mock('@/lib/useAnalyticsData', () => ({ useAnalyticsData: () => ({ kpiMetrics, loading: false, error: null, addKpiMetric: stan.dodaj, updateKpiMetric: stan.popraw }) }))
const { default: KomisjeClient } = await import('./KomisjeClient')

beforeEach(() => { stan.rola = 'owner'; stan.dodaj.mockReset().mockResolvedValue(undefined); stan.popraw.mockReset().mockResolvedValue(undefined) })
const wpisz = (opis: string, v: string) => { const p = screen.getByLabelText(opis); fireEvent.change(p, { target: { value: v } }); fireEvent.blur(p); return p as HTMLInputElement }

describe('Komisje', () => {
  it('kliknięcie komisji pokazuje jej szczegóły', () => {
    render(<KomisjeClient />)
    expect(screen.getByRole('heading', { name: 'HR' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Promocja' }))
    expect(screen.getByRole('heading', { name: 'Promocja' })).toBeTruthy()
    expect((screen.getByLabelText(`Promocja, Team: Bal, ${T}`) as HTMLInputElement).value).toBe('8')
  })

  it('istniejącą liczbę poprawia, a pustą dopisuje', async () => {
    render(<KomisjeClient />)
    wpisz(`HR, Zebranie: Maj, ${T}`, '16')
    wpisz(`HR, Zebranie: Luty, ${T}`, '9')
    await waitFor(() => expect(stan.dodaj).toHaveBeenCalledWith({ kategoria: 'Komisja HR', nazwa: 'Zebranie: Luty', okres: T, wartosc: 9 }))
    expect(stan.popraw).toHaveBeenCalledWith(`Komisja HR|Zebranie: Maj|${T}`, { wartosc: 16 })
  })

  it('po nieudanym zapisie mówi o tym i wraca do poprzedniej liczby', async () => {
    stan.popraw.mockRejectedValue(new Error('arkusz zajęty'))
    render(<KomisjeClient />)
    const pole = wpisz(`HR, Zebranie: Maj, ${T}`, '99')
    expect((await screen.findByRole('alert')).textContent).toContain('arkusz zajęty')
    expect(pole.value).toBe('15')
  })

  it('następca wraca do starszego roku i uzupełnia pominięty', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2029-11-20T12:00:00Z') })
    render(<KomisjeClient />)
    // Po kilku pustych latach tabela pokazuje te same lata co porównanie nad nią.
    expect((screen.getByLabelText(`HR, Zebranie: Maj, ${T}`) as HTMLInputElement).value).toBe('15')
    fireEvent.change(screen.getByLabelText('Rok'), { target: { value: '2029/2030' } })
    expect(screen.getByLabelText('HR, Zebranie: Maj, 2029/2030')).toBeTruthy()
    // Projekty z ostatniego wpisanego roku czekają na nowe liczby.
    expect(screen.getByLabelText('HR, Team: Bal, 2029/2030')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Rok'), { target: { value: T } })
    expect((screen.getByLabelText('HR, Zebranie: Maj, 2024/2025') as HTMLInputElement).value).toBe('12')
    wpisz('HR, Zebranie: Maj, 2026/2027', '18')
    await waitFor(() => expect(stan.dodaj).toHaveBeenCalledWith({ kategoria: 'Komisja HR', nazwa: 'Zebranie: Maj', okres: '2026/2027', wartosc: 18 }))
    vi.useRealTimers()
  })

  it('nowa komisja i nowy projekt mają gdzie dostać pierwszą liczbę', async () => {
    render(<KomisjeClient />)
    const dodaj = (pole: string, nazwa: string, przycisk: string) => {
      fireEvent.change(screen.getByLabelText(pole), { target: { value: nazwa } })
      fireEvent.click(screen.getByRole('button', { name: przycisk }))
    }
    dodaj('Nowa komisja', 'Sport', 'Dodaj komisję')
    expect(screen.getByRole('heading', { name: 'Sport' })).toBeTruthy()
    dodaj('Nowy projekt', 'Regaty', 'Dodaj projekt')
    wpisz(`Sport, Team: Regaty, ${T}`, '4')
    await waitFor(() => expect(stan.dodaj).toHaveBeenCalledWith({ kategoria: 'Komisja Sport', nazwa: 'Team: Regaty', okres: T, wartosc: 4 }))
  })

  it('bez prawa zapisu są same liczby', () => {
    stan.rola = 'viewer'
    render(<KomisjeClient />)
    expect(screen.queryAllByRole('spinbutton')).toHaveLength(0)
    expect(within(screen.getAllByRole('table')[1]).getByText('15')).toBeTruthy()
  })
})
