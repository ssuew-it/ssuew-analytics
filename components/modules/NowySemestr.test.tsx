import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Czlonek } from '@/types'
import { NowySemestr } from './NowySemestr'

const DZIS = { rok: 2027, miesiac: 4, dzien: 2 }
const os = (id: string, aktywnosc: number[]): Czlonek => ({ id, kohorta_edycja: "J'25", imie_nazwisko: `Osoba ${id}`, status: 'aktywny', aktywnosc, created_at: '' })
const odswiez = vi.fn(async () => {})
const LISTA = [os('a', [1, 1]), os('b', [1, 1])]

describe('Nowy semestr', () => {
  it('zaznacza wszystkich, a odznaczony zostaje alumnem', async () => {
    const onZapisz = vi.fn().mockResolvedValue(undefined)
    const { rerender } = render(<NowySemestr czlonkowie={LISTA} dzis={DZIS} onOdswiez={odswiez} onZapisz={onZapisz} />)
    fireEvent.click(screen.getByRole('button', { name: 'Oznacz wszystkich' }))
    fireEvent.click(await screen.findByLabelText('Osoba b'))
    // Świeża lista przed oznaczaniem - inaczej zapis cofnąłby kliknięcia z siatki.
    expect(odswiez).toHaveBeenCalled()
    expect(onZapisz).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz: 1 działa dalej, 1 odeszło' }))
    await waitFor(() => expect(onZapisz).toHaveBeenCalledWith([{ id: 'a', aktywnosc: [1, 1, 1] }, { id: 'b', status: 'alumn' }]))
    rerender(<NowySemestr czlonkowie={[os('a', [1, 1, 1])]} dzis={DZIS} onOdswiez={odswiez} onZapisz={onZapisz} />)
    expect((await screen.findByRole('status')).textContent).toContain("Semestr W'27 oznaczony")
  })

  it('po błędzie lista zostaje razem z odznaczeniami', async () => {
    render(<NowySemestr czlonkowie={LISTA} dzis={DZIS} onOdswiez={odswiez} onZapisz={vi.fn().mockRejectedValue(new Error('Zapisano 20 z 45 osób.'))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Oznacz wszystkich' }))
    fireEvent.click(await screen.findByLabelText('Osoba b'))
    fireEvent.click(screen.getByRole('button', { name: /^Zapisz/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('20 z 45')
    expect((screen.getByLabelText('Osoba b') as HTMLInputElement).checked).toBe(false)
  })

  it('znika, gdy wszyscy są oznaczeni', () => {
    const { container } = render(<NowySemestr czlonkowie={[os('a', [1, 1, 1])]} dzis={DZIS} onOdswiez={odswiez} onZapisz={vi.fn()} />)
    expect(container.innerHTML).toBe('')
  })
})
