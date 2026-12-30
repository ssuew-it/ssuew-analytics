import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'

const b = vi.hoisted(() => ({ mozliwosc: vi.fn(), toUrzadzenie: vi.fn(), wlaczPowiadomienia: vi.fn(), wylaczPowiadomienia: vi.fn() }))
vi.mock('@/lib/nadzis/przegladarka', () => ({ ...b, nazwaUrzadzenia: () => 'iPhone' }))

import { UstawieniaPowiadomien } from './UstawieniaPowiadomien'

const pobierz = vi.fn()
const pokaz = (n: Partial<Parameters<typeof UstawieniaPowiadomien>[0]> = {}) =>
  act(async () => { render(<UstawieniaPowiadomien ustawienia={{ mail: false, adres: '', alarm: true, pr: true }} urzadzenia={[]} klucz="K" {...n} />) })
const klik = (nazwa: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', { name: nazwa })) })

beforeEach(() => {
  Object.values(b).forEach((f) => f.mockReset())
  b.mozliwosc.mockReturnValue('tak')
  b.toUrzadzenie.mockResolvedValue(null)
  pobierz.mockReset()
  vi.stubGlobal('fetch', pobierz)
})
afterEach(() => vi.unstubAllGlobals())

describe('UstawieniaPowiadomien', () => {
  it('zapisuje adres i włącza poranny mail', async () => {
    pobierz.mockResolvedValue(new Response('{"mail":true,"adres":"ktos@example.com"}'))
    await pokaz()
    fireEvent.change(screen.getByLabelText('Adres'), { target: { value: 'ktos@example.com' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Wysyłaj codziennie rano' }))
    await klik('Zapisz')
    expect(JSON.parse(pobierz.mock.calls[0][1].body)).toEqual({ mail: true, adres: 'ktos@example.com', alarm: true, pr: true })
    expect(screen.getByRole('status')).toHaveTextContent('Mail będzie przychodził na ktos@example.com')
    expect(screen.getByRole('button', { name: 'Wyślij próbę' })).toBeEnabled()
  })

  it('przełącznik alarmu nie zapisuje adresu, który ktoś dopiero wpisuje', async () => {
    pobierz.mockResolvedValue(new Response('{"mail":false,"adres":"","alarm":false}'))
    await pokaz()
    fireEvent.change(screen.getByLabelText('Adres'), { target: { value: 'w-trakcie' } })
    await act(async () => { fireEvent.click(screen.getByRole('checkbox', { name: /Alarm, gdy strona/ })) })
    expect(JSON.parse(pobierz.mock.calls[0][1].body)).toEqual({ mail: false, adres: '', alarm: false, pr: true })
    expect(screen.getByRole('checkbox', { name: /Alarm, gdy strona/ })).not.toBeChecked()
  })

  it('włącza powiadomienia na tym urządzeniu i pokazuje je na liście', async () => {
    b.wlaczPowiadomienia.mockResolvedValue({ endpoint: 'https://p.test/1', keys: { p256dh: 'p', auth: 'a' } })
    pobierz.mockResolvedValue(new Response('{"id":"u1","nazwa":"iPhone","dodane":1}', { status: 201 }))
    await pokaz()
    await klik('Włącz na tym urządzeniu')
    expect(b.wlaczPowiadomienia).toHaveBeenCalledWith('K')
    expect(screen.getByText(/to urządzenie/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Włącz na tym urządzeniu' })).toBeNull()
  })

  it('odmowa zgody - komunikat i nic nie idzie na serwer', async () => {
    b.wlaczPowiadomienia.mockRejectedValue(new Error('Powiadomienia są zablokowane'))
    await pokaz()
    await klik('Włącz na tym urządzeniu')
    expect(screen.getByRole('alert')).toHaveTextContent('Powiadomienia są zablokowane')
    expect(pobierz).not.toHaveBeenCalled()
  })

  it('iPhone w Safari: instrukcja dodania do ekranu zamiast przycisku', async () => {
    b.mozliwosc.mockReturnValue('dodaj-do-ekranu')
    await pokaz()
    expect(screen.getByText(/Do ekranu początkowego/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Włącz na tym urządzeniu' })).toBeNull()
  })

  it('wyłączenie tego urządzenia wypisuje też przeglądarkę', async () => {
    b.toUrzadzenie.mockResolvedValue('u1')
    b.wylaczPowiadomienia.mockResolvedValue(undefined)
    pobierz.mockResolvedValue(new Response('{"ok":true}'))
    await pokaz({ urzadzenia: [{ id: 'u1', nazwa: 'iPhone', dodane: 1 }] })
    await klik('Wyłącz: iPhone')
    expect(b.wylaczPowiadomienia).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Włącz na tym urządzeniu' })).toBeInTheDocument()
  })
})
