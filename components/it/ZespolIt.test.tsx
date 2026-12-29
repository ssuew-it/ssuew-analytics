import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
const m = vi.hoisted(() => ({ zapisz: vi.fn(), zamknij: vi.fn(), refresh: vi.fn(), wywolaj: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: m.refresh }) }))
vi.mock('@/lib/it/klient', () => ({ klientIt: { zapiszDostep: m.zapisz, zamknijZgloszenie: m.zamknij } }))
vi.mock('@/lib/asystent/klient', () => ({ json: (_: string, b: unknown) => b, wywolaj: m.wywolaj }))
import type { Planeta } from '@/lib/it/konstelacja'
import { FormularzZgloszenia } from './FormularzZgloszenia'
import { MapaIt } from './MapaIt'
import { RejestrDostepow } from './RejestrDostepow'
import { Zgloszenia } from './Zgloszenia'

const klik = (e: HTMLElement) => act(async () => void fireEvent.click(e))
beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset()
  m.zapisz.mockResolvedValue({ ok: true })
  m.zamknij.mockResolvedValue({ ok: true })
  m.wywolaj.mockResolvedValue({ ok: true })
})

describe('MapaIt', () => {
  const p = (nazwa: string, stan: Planeta['stan']): Planeta => ({ nazwa, opis: '', stan, sprawy: 0, opiekun: '', narzedzia: [{ nazwa: 'GitHub', url: `https://github.com/o/${nazwa}`, usluga: 'github' }] })
  it('zaczyna od projektu z awarią, a kliknięcie pokazuje narzędzia innego', async () => {
    render(<MapaIt planety={[p('a', 'ok'), p('b', 'awaria')]} />)
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/o/b')
    await klik(screen.getByRole('button', { name: 'a: działa' }))
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/o/a')
  })
})

describe('RejestrDostepow', () => {
  it('odejście osoby: odhaczenie zdejmuje ją tylko z tego dostępu', async () => {
    const d = { id: '1', nazwa: 'Vercel', rodzaj: 'konto' as const, url: null, osoby: ['Ola', 'Jan'], wygasa: null, uwagi: '' }
    render(<RejestrDostepow dzis="2026-12-29" lista={[d, { ...d, id: '2', nazwa: 'Domena', osoby: ['Jan'] }]} />)
    fireEvent.change(screen.getByLabelText('Pokaż dostępy osoby'), { target: { value: 'Ola' } })
    expect(screen.queryByText('Domena')).toBeNull()
    await klik(screen.getByRole('button', { name: 'Dostęp odebrany' }))
    expect(m.zapisz).toHaveBeenCalledWith({ ...d, osoby: ['Jan'] })
  })
})

describe('Zgloszenia', () => {
  it('zamknięcie pyta, zanim usunie', async () => {
    render(<Zgloszenia lista={[{ id: 'z1', projekt: 'crmp-system', rodzaj: 'blad', opis: 'Nie działa zapis', kontakt: 'ola@x.pl', kiedy: 0 }]} />)
    expect(screen.getByRole('link', { name: 'Przenieś na GitHuba' }).getAttribute('href')).not.toContain('ola')
    await klik(screen.getByRole('button', { name: 'Załatwione' }))
    expect(m.zamknij).not.toHaveBeenCalled()
    await klik(screen.getByRole('button', { name: 'Usuń' }))
    expect(m.zamknij).toHaveBeenCalledWith('z1')
  })
})

describe('FormularzZgloszenia', () => {
  it('bierze stronę z adresu, błąd zostawia wpisany tekst, sukces dziękuje', async () => {
    window.history.replaceState(null, '', '/zglos?projekt=crmp-system')
    const { container } = render(<FormularzZgloszenia />)
    expect(screen.getByLabelText('Rezerwacje stoisk i sal')).toBeChecked()
    fireEvent.click(screen.getByLabelText('Coś działa źle'))
    const opis = screen.getByRole('textbox', { name: /Opisz to/ })
    fireEvent.change(opis, { target: { value: 'Nie działa zapis sali' } })
    const wyslij = () => act(async () => void fireEvent.submit(container.querySelector('form')!))
    m.wywolaj.mockRejectedValueOnce(new Error('Brak sieci'))
    await wyslij()
    expect(screen.getByRole('alert')).toHaveTextContent('Brak sieci')
    expect(opis).toHaveValue('Nie działa zapis sali')
    await wyslij()
    expect(m.wywolaj).toHaveBeenLastCalledWith('/api/zglos', { projekt: 'crmp-system', rodzaj: 'blad', opis: 'Nie działa zapis sali', kontakt: '', strona_www: '' })
    expect(within(screen.getByRole('status')).getByText('Dziękujemy, mamy to')).toBeInTheDocument()
  })
})
