import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ wywolaj: vi.fn() }))
vi.mock('@/lib/asystent/klient', () => ({ json: (metoda: string, x: unknown) => ({ metoda, x }), wywolaj: m.wywolaj }))
import { Sprawozdanie } from './Sprawozdanie'

const props = { zakres: { id: '2026', nazwa: 'Rok akademicki 2026/2027', trwa: true }, zakresy: [{ id: '2026', nazwa: 'Rok' }], szkic: [{ id: 'projekty', tytul: 'Projekty', tekst: 'Z danych' }], poprawki: {}, zawiodly: [] }
afterEach(() => { cleanup(); m.wywolaj.mockReset() })

it('zapisuje tylko zmienione sekcje', async () => {
  m.wywolaj.mockResolvedValue({})
  render(<Sprawozdanie {...props} />)
  const zapis = screen.getByRole<HTMLButtonElement>('button', { name: 'Zapisz poprawki' })
  expect(zapis.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Wstęp'), { target: { value: 'Mój wstęp' } })
  fireEvent.click(zapis)
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Zapisane.'))
  expect(m.wywolaj.mock.calls[0][1].x).toEqual({ zakres: '2026', sekcje: { wstep: 'Mój wstęp' } })
})
it('„Przywróć z danych” oddaje tekst szkicu', () => {
  render(<Sprawozdanie {...props} poprawki={{ projekty: 'Po mojemu' }} />)
  const pole = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Projekty' })
  expect(pole.value).toBe('Po mojemu')
  fireEvent.click(screen.getByRole('button', { name: /Przywróć/ }))
  expect(pole.value).toBe('Z danych')
})
it('gdy poprawek nie odczytano, zapis jest zablokowany', () => {
  render(<Sprawozdanie {...props} poprawki={null} />)
  fireEvent.change(screen.getByLabelText('Wstęp'), { target: { value: 'x' } })
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zapisz poprawki' }).disabled).toBe(true)
  expect(screen.getByRole('alert').textContent).toMatch(/zapis jest wyłączony/)
})
