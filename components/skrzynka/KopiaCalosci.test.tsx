import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const fetchZSesja = vi.hoisted(() => vi.fn())
vi.mock('@/lib/auth/odnow', () => ({ fetchZSesja }))
import { KopiaCalosci } from './KopiaCalosci'

const odp = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } })
afterEach(() => fetchZSesja.mockReset())

it('pokazuje brak kopii, robi ją i podaje link', async () => {
  fetchZSesja.mockResolvedValueOnce(odp({ kiedy: null, link: null, blad: null })).mockResolvedValueOnce(odp({ kiedy: Date.UTC(2026, 11, 28), link: 'https://drive/f', blad: null }))
  render(<KopiaCalosci przycisk="" />)
  expect(await screen.findByText('Kopii jeszcze nie było.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Zrób kopię teraz' }))
  expect(await screen.findByRole('link', { name: 'otwórz na Dysku' })).toHaveAttribute('href', 'https://drive/f')
})

it('błąd kopii mówi, co zrobić', async () => {
  fetchZSesja.mockResolvedValueOnce(odp({ kiedy: null, link: null, blad: null })).mockResolvedValueOnce(odp({ error: 'Połącz Dysk ponownie' }, 409))
  render(<KopiaCalosci przycisk="" />)
  await screen.findByText('Kopii jeszcze nie było.')
  fireEvent.click(screen.getByRole('button', { name: 'Zrób kopię teraz' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Połącz Dysk ponownie')
})
