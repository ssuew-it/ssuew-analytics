import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ stan: vi.fn(), zapisz: vi.fn() }))
vi.mock('@/lib/useStanArkusza', () => ({ useStanArkusza: () => m.stan() }))
import { UzupelnijDane } from './UzupelnijDane'

const kpi = (nazwa: string, okres: string, wartosc: number) => ({ id: nazwa + okres, kategoria: 'Wydarzenia', nazwa, okres, wartosc, created_at: '' })
const arkusz = (x = {}) => ({ stan: { rekrutacje: [], kohorty: [], kpi: [kpi('JWK', '2025/2026', 50)], projekty: [], czlonkowie: [] }, zapisz: m.zapisz, laduje: false, bledy: [], ...x })

beforeEach(() => {
  m.stan.mockReset().mockReturnValue(arkusz())
  m.zapisz.mockReset().mockResolvedValue({ dodane: 1, poprawione: 1, bezZmian: 0, przerwano: null })
})

describe('UzupelnijDane', () => {
  it('bez odczytanego arkusza nie da się nic zapisać', () => {
    m.stan.mockReturnValue(arkusz({ bledy: ['KPI: zajęty'] }))
    render(<UzupelnijDane tryb="tabela" />)
    expect(screen.getByRole('alert')).toHaveTextContent('KPI: zajęty')
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('tabela: podgląd różnic, odznaczony wiersz nie idzie do zapisu', async () => {
    render(<UzupelnijDane tryb="tabela" />)
    fireEvent.change(screen.getByLabelText('Tabela do wklejenia'), { target: { value: 'ZAPISANI NA WYDARZENIA\nJWK 24/25\t43\nJWK 25/26\t52\nGala 24/25\t64' } })
    expect(screen.getByText('nowe 2, zmiany 1, już jest 0, z błędem 0')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /JWK, 2025\/2026.*50 → 52/ })).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: /Gala/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz w arkuszu (2)' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('dodane: 1, poprawione: 1'))
    expect(m.zapisz.mock.calls[0][0].map((w: { pola: { wartosc: number } }) => w.pola.wartosc)).toEqual([43, 52])
  })

  it('braki: zapisuje tylko wpisane, a tekst zamiast liczby blokuje zapis', async () => {
    render(<UzupelnijDane tryb="braki" />)
    const pola = screen.getAllByPlaceholderText('zgłoszenia')
    fireEvent.change(pola[0], { target: { value: 'dużo' } })
    expect(screen.getByRole('button', { name: /Zapisz wpisane/ })).toBeDisabled()
    fireEvent.change(pola[0], { target: { value: '120' } })
    expect(screen.getByRole('alert')).toHaveTextContent('brakuje: przyjęci')
    fireEvent.change(screen.getAllByPlaceholderText('przyjęci')[0], { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz wpisane (1)' }))
    await waitFor(() => expect(m.zapisz).toHaveBeenCalledTimes(1))
    expect(m.zapisz.mock.calls[0][0][0]).toMatchObject({ zbior: 'rekrutacje', pola: { zgloszenia: 120, przyjeci: 40 } })
    await waitFor(() => expect(pola[0]).toHaveValue(''))
  })

  it('przerwany zapis zostawia wpisane liczby', async () => {
    m.zapisz.mockResolvedValue({ dodane: 0, poprawione: 0, bezZmian: 0, przerwano: 'KPI: nie odpowiedział' })
    render(<UzupelnijDane tryb="braki" />)
    fireEvent.change(screen.getAllByPlaceholderText('zgłoszenia')[0], { target: { value: '120' } })
    fireEvent.change(screen.getAllByPlaceholderText('przyjęci')[0], { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: /Zapisz wpisane/ }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('nie odpowiedział'))
    expect(screen.getAllByPlaceholderText('zgłoszenia')[0]).toHaveValue('120')
  })
})
