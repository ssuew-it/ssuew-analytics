import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PorownanieOdpraw } from './PorownanieOdpraw'

afterEach(() => vi.unstubAllGlobals())

it('układa obie odprawy, a wybrać można tylko model, który odpowiedział', async () => {
  const f = vi.fn(async (_url: string, init: RequestInit) => {
    const { wariant } = JSON.parse(init.body as string)
    if (init.method === 'PUT') return new Response(JSON.stringify({ wariant }))
    return new Response(JSON.stringify({
      model: wariant, czasMs: 8000, tokeny: { wejscie: 10_000, wyjscie: 1_000 },
      odprawa: { podsumowanie: `Pisze ${wariant}.`, zagrozenia: [], dzis: [] },
    }))
  })
  vi.stubGlobal('fetch', f)
  render(<PorownanieOdpraw wybrany="szybki" />)
  const mocny = within(screen.getByRole('region', { name: 'Mocny' }))
  expect(mocny.getByRole('button', { name: 'Wybierz ten' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: /Ułóż obie/ }))
  expect(await screen.findByText('Pisze szybki.')).toBeInTheDocument()
  expect(await mocny.findByText('Pisze mocny.')).toBeInTheDocument()
  fireEvent.click(mocny.getByRole('button', { name: 'Wybierz ten' }))
  expect(await mocny.findByText('Układa odprawy')).toBeInTheDocument()
  expect(f).toHaveBeenLastCalledWith('/api/asystent/porownanie', expect.objectContaining({ method: 'PUT' }))
})

it('błąd jednego modelu nie zabiera wyniku drugiego', async () => {
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) =>
    JSON.parse(init.body as string).wariant === 'mocny'
      ? new Response(JSON.stringify({ error: 'Asystent jest przeciążony.' }), { status: 503 })
      : new Response(JSON.stringify({ model: 'm', czasMs: 1000, odprawa: { podsumowanie: 'Jest.', zagrozenia: [], dzis: [] } }))))
  render(<PorownanieOdpraw wybrany="szybki" />)
  fireEvent.click(screen.getByRole('button', { name: /Ułóż obie/ }))
  expect(await screen.findByText('Jest.')).toBeInTheDocument()
  expect(await screen.findByRole('alert')).toHaveTextContent('przeciążony')
  expect(screen.getByRole('button', { name: 'Wybierz ten' })).toBeDisabled()
})
