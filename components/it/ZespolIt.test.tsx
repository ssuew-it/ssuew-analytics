import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
const m = vi.hoisted(() => ({ zapisz: vi.fn(), zamknij: vi.fn(), refresh: vi.fn(), wywolaj: vi.fn(), zadanie: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: m.refresh }) }))
vi.mock('@/lib/it/klient', () => ({ klientIt: { zapiszDostep: m.zapisz, zamknijZgloszenie: m.zamknij, zapiszZadanie: m.zadanie } }))
vi.mock('@/lib/asystent/klient', () => ({ json: (_: string, b: unknown) => b, wywolaj: m.wywolaj }))
import type { Planeta } from '@/lib/it/konstelacja'
import { FormularzZgloszenia } from './FormularzZgloszenia'
import { MapaIt } from './MapaIt'
import { Przypnij } from './Przypnij'
import { TablicaIt } from './TablicaIt'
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
  it('każdy system prowadzi do swojej strony i ma skrót do kodu', () => {
    render(<MapaIt planety={[p('admin-os', 'ok'), p('crmp-system', 'awaria')]} />)
    expect(screen.getByRole('link', { name: /CRA.*nie działa/ })).toHaveAttribute('href', '/it/crmp-system')
    expect(screen.getByRole('link', { name: 'GitHub: CRA' })).toHaveAttribute('href', 'https://github.com/o/crmp-system')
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
    expect(screen.getByLabelText('Centralny Rejestr Administracyjny Samorządu (CRA)')).toBeChecked()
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

describe('TablicaIt', () => {
  const z = { id: '1', tytul: 'Nowe logo', projekt: 'admin-os', kto: '', termin: null, link: null, stan: 'czeka' as const, przypiete: false, zmiana: 0 }
  it('strzałka przesuwa kartę dalej, pinezka ją przypina', async () => {
    m.zadanie.mockResolvedValue({ ok: true })
    render(<TablicaIt lista={[z]} dzis="2026-12-29" teraz={0} />)
    await klik(screen.getByRole('button', { name: 'Dalej: Nowe logo' }))
    expect(m.zadanie).toHaveBeenLastCalledWith({ ...z, stan: 'robie' })
    await klik(screen.getByRole('button', { name: 'Przypnij: Nowe logo' }))
    expect(m.zadanie).toHaveBeenLastCalledWith({ ...z, przypiete: true })
    expect(m.refresh).toHaveBeenCalledTimes(2)
  })
  it('przeciągnięta karta zmienia kolumnę', async () => {
    m.zadanie.mockResolvedValue({ ok: true })
    render(<TablicaIt lista={[z]} dzis="2026-12-29" teraz={0} />)
    const dane = new Map<string, string>()
    const dataTransfer = { setData: (t: string, v: string) => dane.set(t, v), getData: (t: string) => dane.get(t) ?? '' }
    fireEvent.dragStart(screen.getByRole('listitem'), { dataTransfer })
    await act(async () => void fireEvent.drop(screen.getByRole('region', { name: /Gotowe/ }), { dataTransfer }))
    expect(m.zadanie).toHaveBeenCalledWith({ ...z, stan: 'gotowe' })
  })
  it('nowe zadanie dostaje wybrany system, a karta z PR pokazuje jego numer', async () => {
    m.zadanie.mockResolvedValue({ ok: true })
    render(<TablicaIt lista={[{ ...z, link: 'https://github.com/ssuew-it/admin-os/pull/6' }]} dzis="2026-12-29" teraz={0} />)
    expect(screen.getByRole('listitem')).toHaveTextContent('AdminOS · PR #6')
    fireEvent.change(screen.getByRole('textbox', { name: 'Nowe zadanie' }), { target: { value: 'Kopia bazy' } })
    fireEvent.change(screen.getByLabelText('System nowego zadania'), { target: { value: 'crmp-system' } })
    await klik(screen.getByRole('button', { name: 'Dodaj' }))
    expect(m.zadanie).toHaveBeenLastCalledWith(expect.objectContaining({ tytul: 'Kopia bazy', projekt: 'crmp-system' }))
  })
  it('nieudany zapis zostawia wpisany tekst', async () => {
    m.zadanie.mockRejectedValue(new Error('Brak sieci'))
    render(<TablicaIt lista={[]} dzis="2026-12-29" teraz={0} />)
    const pole = screen.getByRole('textbox', { name: 'Nowe zadanie' })
    fireEvent.change(pole, { target: { value: 'Kopia bazy' } })
    await klik(screen.getByRole('button', { name: 'Dodaj' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Brak sieci')
    expect(pole).toHaveValue('Kopia bazy')
  })
})

describe('Przypnij', () => {
  it('sprawa z GitHuba ląduje na tablicy z linkiem', async () => {
    m.zadanie.mockResolvedValue({ ok: true })
    render(<Przypnij tytul="Popraw zapis" projekt="adapciak" link="https://github.com/x" />)
    await klik(screen.getByRole('button', { name: 'Na tablicę: Popraw zapis' }))
    expect(m.zadanie).toHaveBeenCalledWith(expect.objectContaining({ tytul: 'Popraw zapis', projekt: 'adapciak', link: 'https://github.com/x', przypiete: true }))
    expect(screen.getByText('na tablicy')).toBeInTheDocument()
  })
})
