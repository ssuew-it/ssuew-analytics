import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const stan = vi.hoisted(() => ({ tab: 'rekrutacja', rekrutacja: vi.fn(), kpi: vi.fn() }))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams({ tab: stan.tab }) }))
vi.mock('@/lib/auth/useAuth', () => ({ useAuth: () => ({ rola: 'owner', laduje: false }) }))
vi.mock('@/lib/useProjekty', () => ({ useProjekty: () => ({ dodajProjekt: vi.fn() }) }))
const serie = [{ kategoria: 'SKS', nazwa: 'Maj', punkty: [{ id: '1', okres: '2026/2027', wartosc: 5 }] }]
vi.mock('@/lib/useAnalyticsData', () => ({ useAnalyticsData: () => ({ serie, rekrutacje: [], kohorty: [], addRekrutacja: stan.rekrutacja, addKohorta: vi.fn(), addKpiMetric: stan.kpi, addKpiMetricsBulk: vi.fn() }) }))
const { default: WpisClient } = await import('./WpisClient')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-11-20T12:00:00Z') })
  stan.rekrutacja.mockReset().mockResolvedValue(undefined)
  stan.kpi.mockReset().mockResolvedValue(undefined)
})
afterEach(() => vi.useRealTimers())
const wpisz = (opis: string, value: string) => fireEvent.change(screen.getByLabelText(opis), { target: { value } })

describe('Wpisz dane u następcy', () => {
  it('sezon i rok rekrutacji biorą się z nazwy edycji', async () => {
    stan.tab = 'rekrutacja'
    render(<WpisClient />)
    wpisz('Edycja', 'w28')
    expect(screen.getByText(/wiosna 2028/)).toBeTruthy()
    wpisz('Zgłoszenia', '40')
    wpisz('Przyjęci', '12')
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz rekrutację' }))
    await waitFor(() => expect(stan.rekrutacja).toHaveBeenCalledWith({ edycja: "W'28", sezon: 'wiosna', rok: 2028, zgloszenia: 40, przyjeci: 12 }))
  })

  it('nieczytelnej edycji nie da się zapisać', () => {
    stan.tab = 'rekrutacja'
    render(<WpisClient />)
    wpisz('Edycja', 'nowa')
    expect((screen.getByRole('button', { name: 'Zapisz rekrutację' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('pomiar bez okresu trafia do bieżącego roku, nie do roku poprzednika', async () => {
    stan.tab = 'kpi'
    render(<WpisClient />)
    wpisz('Nazwa', 'Listopad')
    wpisz('Wartość', '9')
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz pomiar' }))
    await waitFor(() => expect(stan.kpi).toHaveBeenCalledWith({ kategoria: 'SKS', nazwa: 'Listopad', okres: '2027/2028', wartosc: 9 }))
  })
})
