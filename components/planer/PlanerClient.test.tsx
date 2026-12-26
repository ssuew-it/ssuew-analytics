import { zapiszSzkic } from '@/lib/paleta/szkic'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { POLA_DOMYSLNE, type Semestr, type Wydarzenie } from '@/lib/planer/typy'

// Subskrypcje Firestore podstawione - test sam decyduje, kiedy przychodzi pierwszy obraz.
const { firestore, nic } = vi.hoisted(() => ({
  firestore: { wydarzenia: null as null | ((w: Wydarzenie[]) => void) },
  nic: () => () => {},
}))
vi.mock('@/lib/planer/zapis', () => ({
  subskrybujWydarzenia: (_s: string, gdy: (w: Wydarzenie[]) => void) => {
    firestore.wydarzenia = gdy
    return () => {}
  },
  subskrybujTrybWspolny: nic, subskrybujPropozycje: nic, subskrybujKomentarze: nic, subskrybujObecnosc: nic,
  dodajWydarzenie: vi.fn(), zmienWydarzenie: vi.fn(), usunWydarzenie: vi.fn(), ustawTrybWspolny: vi.fn(),
  przyjmijPropozycje: vi.fn(), odrzucPropozycje: vi.fn(), dodajKomentarz: vi.fn(), zapiszObecnosc: vi.fn(),
}))
vi.mock('@/lib/planer/serwer', () => ({
  dodajPrzezSerwer: vi.fn(), przeniesPrzezSerwer: vi.fn(), zglosKomentarz: vi.fn(), zglosNowe: vi.fn(),
  zglosObecnosc: vi.fn(), zglosPrzeniesienie: vi.fn(), zmienPrzezSerwer: vi.fn(),
}))
vi.mock('@/lib/planer/sklad', () => ({ subskrybujSklad: nic, zapiszSklad: vi.fn() }))

import { PlanerClient } from '@/components/planer/PlanerClient'
import { ustawTrybWspolny } from '@/lib/planer/zapis'

const SEMESTR: Semestr = {
  id: '2026Z',
  nazwa: 'Zimowy 2026/2027',
  miesiace: [{ m: 10, y: 2026 }, { m: 11, y: 2026 }, { m: 12, y: 2026 }, { m: 1, y: 2027 }, { m: 2, y: 2027 }],
  archiwalny: false,
}
const ZEBRANIE: Wydarzenie = {
  id: '1', tytul: 'ZEBRANIE ZARZĄDU', kategoria: 'ZEBRANIA',
  rok: 2026, miesiac: 11, dzien: 18, godzina: '18:00', sala: '110', osoby: ['wszyscy'],
  ...POLA_DOMYSLNE,
}

const planer = (rola: 'owner' | 'board' = 'owner') =>
  render(<PlanerClient semestr={SEMESTR} rola={rola} kto="kontakt@samorzad.ue.wroc.pl" poczatkowy={null} naZywo />)

afterEach(() => {
  vi.useRealTimers()
  firestore.wydarzenia = null
  vi.unstubAllGlobals()
})

describe('PlanerClient', () => {
  it('dopóki Firestore nie odpowie - „Wczytuję kalendarz”, nie „semestr jest pusty”', () => {
    planer()
    expect(screen.getByRole('status')).toHaveTextContent(/Wczytuję kalendarz/)
    expect(screen.queryByText(/jest jeszcze pusty/)).not.toBeInTheDocument()
    act(() => firestore.wydarzenia?.([]))
    expect(screen.getByText(/jest jeszcze pusty/)).toBeInTheDocument()
    expect(screen.queryByText(/Wczytuję kalendarz/)).not.toBeInTheDocument()
  })

  it('w trakcie semestru otwiera się na bieżącym miesiącu, nie na pierwszym', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 17, 12)))
    planer()
    act(() => firestore.wydarzenia?.([ZEBRANIE]))
    expect(screen.getByText('Listopad 2026')).toBeInTheDocument()
    expect(screen.queryByText('Październik 2026')).not.toBeInTheDocument()
  })

  it('na krańcu semestru strzałka prowadzi do sąsiedniego semestru, od razu na właściwy miesiąc', () => {
    render(<PlanerClient semestr={SEMESTR} rola="owner" kto="k" poczatkowy={null} naZywo start={{ m: 2, y: 2027 }} nastepny={{ m: 3, y: 2027 }} />)
    act(() => firestore.wydarzenia?.([ZEBRANIE]))
    expect(screen.getByText('Luty 2027')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Następny miesiąc' })).toHaveAttribute('href', '/planer?semestr=2026L&miesiac=2027-03')
    expect(screen.getByRole('button', { name: 'Poprzedni miesiąc' })).toBeEnabled()
  })

  it('polecenie z Ctrl+K otwiera formularz z dniem i tytułem, zwykłe dodawanie zaczyna od pustego', () => {
    zapiszSzkic('Gala')
    render(<PlanerClient semestr={SEMESTR} rola="owner" kto="k" poczatkowy={null} naZywo start={{ m: 2, y: 2027 }} nowe={12} />)
    act(() => firestore.wydarzenia?.([ZEBRANIE]))
    expect(screen.getByLabelText('Tytuł')).toHaveValue('Gala')
    expect(screen.getByLabelText('Dzień')).toHaveValue('12')
    cleanup()
    planer()
    act(() => firestore.wydarzenia?.([ZEBRANIE]))
    expect(screen.queryByLabelText('Tytuł')).toBeNull()
  })

  it('pusty semestr można otworzyć i obejrzeć jego miesiące', () => {
    planer()
    act(() => firestore.wydarzenia?.([]))
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż miesiące' }))
    expect(screen.getByRole('button', { name: 'Następny miesiąc' })).toBeInTheDocument()
  })

  it('osoba na kodzie widzi rozmowę pobraną z serwera', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 17, 12)))
    const pobierz = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ komentarze: [{ id: 'k', wydarzenieId: '1', tresc: 'przełóżmy', autor: 'Jula', utworzone: 5 }] }),
    })
    vi.stubGlobal('fetch', pobierz)
    render(<PlanerClient semestr={SEMESTR} rola="board" kto="Jula" naZywo={false}
      poczatkowy={{ wydarzenia: [ZEBRANIE], sesja: { wlaczony: false, od: null, przez: null }, sklad: [] }} />)
    fireEvent.click(screen.getAllByText('ZEBRANIE ZARZĄDU')[0])
    expect(await screen.findByText('przełóżmy')).toBeInTheDocument()
    expect(pobierz.mock.calls[0][0]).toContain('zasob=komentarze')
  })

  it('nieudane włączenie sesji pokazuje błąd zamiast ciszy', async () => {
    vi.mocked(ustawTrybWspolny).mockRejectedValueOnce(new Error('brak uprawnień'))
    planer('owner')
    act(() => firestore.wydarzenia?.([ZEBRANIE]))
    fireEvent.click(screen.getByRole('button', { name: /Włącz Sesję/ }))
    expect(await screen.findByText(/brak uprawnień/)).toBeInTheDocument()
  })

  it('zarząd nie widzi przycisku wysyłki do kalendarza; właściciel widzi', () => {
    planer('owner')
    act(() => firestore.wydarzenia?.([ZEBRANIE]))
    expect(screen.getByRole('button', { name: 'Wyślij do Kalendarza Samorządowicza' })).toBeInTheDocument()
    cleanup()
    planer('board')
    act(() => firestore.wydarzenia?.([ZEBRANIE]))
    expect(screen.queryByRole('button', { name: 'Wyślij do Kalendarza Samorządowicza' })).not.toBeInTheDocument()
  })
})
