import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Watek } from '@/components/planer/Watek'
import type { Komentarz } from '@/lib/planer/komentarze'

const komentarze: Komentarz[] = [
  { id: '1', wydarzenieId: 'w1', tresc: 'przenieść?', autor: 'Jula', utworzone: 1 },
]

describe('Watek', () => {
  it('pusty wątek zachęca do napisania', () => {
    render(<Watek komentarze={[]} onDodaj={vi.fn()} />)
    expect(screen.getByText(/nikt jeszcze nic nie napisał/i)).toBeInTheDocument()
  })

  it('pokazuje treść i autora', () => {
    render(<Watek komentarze={komentarze} onDodaj={vi.fn()} />)
    expect(screen.getByText('przenieść?')).toBeInTheDocument()
    expect(screen.getByText(/Jula/)).toBeInTheDocument()
  })

  it('starszy wpis ma datę, dzisiejszy samą godzinę', () => {
    render(<Watek komentarze={[
      { ...komentarze[0], utworzone: new Date(2025, 9, 7, 18, 5).getTime() },
      { ...komentarze[0], id: '2', autor: 'Kuba', utworzone: Date.now() },
    ]} onDodaj={vi.fn()} />)
    expect(screen.getByText(/Jula · 7\.10\.2025, 18:05/)).toBeInTheDocument()
    expect(screen.getByText(/^Kuba · \d{2}:\d{2}$/)).toBeInTheDocument()
  })

  it('nieudane wysłanie zostawia treść i mówi, co się stało', async () => {
    render(<Watek komentarze={[]} onDodaj={() => Promise.reject(new Error('Brak sieci'))} />)
    const pole = screen.getByPlaceholderText(/napisz/i)
    fireEvent.change(pole, { target: { value: 'ważne' } })
    fireEvent.click(screen.getByRole('button', { name: /wyślij/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Brak sieci')
    expect(pole).toHaveValue('ważne')
  })

  it('wysyła wpisaną treść i czyści pole', async () => {
    const onDodaj = vi.fn()
    render(<Watek komentarze={[]} onDodaj={onDodaj} />)
    const pole = screen.getByPlaceholderText(/napisz/i)
    fireEvent.change(pole, { target: { value: 'zgadzam się' } })
    fireEvent.click(screen.getByRole('button', { name: /wyślij/i }))
    expect(onDodaj).toHaveBeenCalledWith('zgadzam się')
    await waitFor(() => expect(pole).toHaveValue(''))
  })

  it('sama spacja nie wysyła', () => {
    const onDodaj = vi.fn()
    render(<Watek komentarze={[]} onDodaj={onDodaj} />)
    fireEvent.change(screen.getByPlaceholderText(/napisz/i), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: /wyślij/i }))
    expect(onDodaj).not.toHaveBeenCalled()
  })
})
