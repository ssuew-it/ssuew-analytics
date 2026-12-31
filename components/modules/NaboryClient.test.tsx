import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const stan = vi.hoisted(() => ({ rola: 'owner', nabory: [] as unknown[], dodaj: vi.fn(), zmien: vi.fn() }))
vi.mock('@/lib/auth/useAuth', () => ({ useAuth: () => ({ rola: stan.rola }) }))
vi.mock('@/lib/useAnalyticsData', () => ({ useAnalyticsData: () => ({ kpiMetrics: [] }) }))
vi.mock('@/lib/czas', () => ({ dzisWarszawa: () => ({ rok: 2027, miesiac: 1, dzien: 12 }) }))
vi.mock('@/lib/useNabory', () => ({ useNabory: () => ({ nabory: stan.nabory, loading: false, blad: null, dodaj: stan.dodaj, zmien: stan.zmien }) }))
const { default: NaboryClient } = await import('./NaboryClient')

const GALA = { id: 'g', funkcja: 'koordynator', projekt: 'Gala', obszar: '', rok: '2026/2027', terminy: '2027-01-10', status: 'trwa', created_at: '' }
const HR = { ...GALA, id: 'h', funkcja: 'zarzad', projekt: '', obszar: 'HR', terminy: '2027-01-08, 2027-01-15' }
beforeEach(() => {
  stan.rola = 'owner'
  stan.nabory = [HR, GALA]
  stan.dodaj.mockReset().mockResolvedValue(undefined)
  stan.zmien.mockReset().mockResolvedValue(undefined)
})
const wpisz = (pole: string, value: string) => fireEvent.change(screen.getByLabelText(pole), { target: { value } })

describe('Nabory', () => {
  it('pokazuje przedłużone nabory i na górze ten po terminie', () => {
    render(<NaboryClient />)
    expect(screen.getByText('1 z 2')).toBeTruthy()
    const wiersze = screen.getAllByRole('listitem')
    expect(wiersze[0].textContent).toContain('Koordynator · Gala')
    expect(wiersze[0].textContent).toContain('po terminie')
    expect(wiersze[1].textContent).toContain('08.01.2027 → 15.01.2027 · przedłużony raz')
  })

  it('przedłużenie dopisuje termin, proponując tydzień od dziś', async () => {
    render(<NaboryClient />)
    fireEvent.click(within(screen.getByRole('group', { name: 'Koordynator · Gala' })).getByRole('button', { name: 'Przedłuż' }))
    expect((screen.getByLabelText('Nowy termin') as HTMLInputElement).value).toBe('2027-01-19')
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz przedłużenie' }))
    await waitFor(() => expect(stan.zmien).toHaveBeenCalledWith('g', { terminy: '2027-01-10, 2027-01-19' }))
  })

  it('termin wcześniejszy od poprzedniego zatrzymuje przed zapisem', () => {
    render(<NaboryClient />)
    fireEvent.click(within(screen.getByRole('group', { name: 'Koordynator · Gala' })).getByRole('button', { name: 'Przedłuż' }))
    wpisz('Nowy termin', '2027-01-02')
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz przedłużenie' }))
    expect(screen.getByRole('alert').textContent).toContain('późniejszy')
    expect(stan.zmien).not.toHaveBeenCalled()
  })

  it('formularz pyta tylko o to, co pasuje do funkcji', async () => {
    render(<NaboryClient />)
    expect(screen.queryByLabelText('Obszar')).toBeNull()
    wpisz('Funkcja', 'zarzad')
    expect(screen.queryByLabelText('Projekt')).toBeNull()
    wpisz('Obszar', 'Finanse')
    wpisz('Termin zgłoszeń', '2027-01-20')
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj nabór' }))
    await waitFor(() => expect(stan.dodaj).toHaveBeenCalledWith({ funkcja: 'zarzad', projekt: '', obszar: 'Finanse', rok: '2026/2027', terminy: '2027-01-20' }))
  })

  it('zarząd tylko ogląda', () => {
    stan.rola = 'board'
    render(<NaboryClient />)
    expect(screen.queryByRole('button', { name: 'Dodaj nabór' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Przedłuż' })).toBeNull()
  })
})
