import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DOMYSLNA_KLASYFIKACJA, DOMYSLNE_PRZELACZNIKI } from '@/lib/skrzynka/domyslne'
import { PrzelacznikiSkrzynki } from '@/components/skrzynka/PrzelacznikiSkrzynki'
import { ZespolSkrzynki } from '@/components/skrzynka/ZespolSkrzynki'
import { KlasyfikacjaSkrzynki } from '@/components/skrzynka/KlasyfikacjaSkrzynki'
import { DziennikDzialan } from '@/components/skrzynka/DziennikDzialan'
import { ZgodnoscEtykiet } from '@/components/skrzynka/ZgodnoscEtykiet'

const klient = { dzialania: vi.fn(), zgodnosc: vi.fn() }
vi.mock('@/lib/skrzynka/klient', () => ({
  klientSkrzynki: {
    dzialania: (...a: unknown[]) => klient.dzialania(...a),
    zgodnosc: (...a: unknown[]) => klient.zgodnosc(...a),
  },
}))

const zapisz = vi.fn()
beforeEach(() => {
  zapisz.mockReset().mockResolvedValue(undefined)
  Object.values(klient).forEach((f) => f.mockReset())
})
const klik = (el: HTMLElement) =>
  act(async () => {
    fireEvent.click(el)
  })

describe('PrzelacznikiSkrzynki', () => {
  it('kliknięcie Tryb próbny zapisuje sam ten przełącznik; przyszłe etapy nieaktywne', async () => {
    render(<PrzelacznikiSkrzynki p={DOMYSLNE_PRZELACZNIKI} zapisz={zapisz} trwa={false} />)
    expect(screen.getByRole('checkbox', { name: 'Tryb próbny' })).toBeChecked()
    await klik(screen.getByRole('checkbox', { name: 'Tryb próbny' }))
    expect(zapisz).toHaveBeenCalledWith({ przelaczniki: { trybProbny: false } })
    expect(screen.getByRole('checkbox', { name: 'Etykiety w Gmailu' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Autozwrotka' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Szkice w Gmailu' })).toBeDisabled()
    expect(screen.getByText('Etykiety w Gmailu (od etapu E3)')).toBeInTheDocument()
    expect(screen.getByText('Tryb próbny - zmiany w Gmailu tylko zapisane w dzienniku')).toBeInTheDocument()
  })
})

describe('ZespolSkrzynki', () => {
  const ANNA = { imie: 'Anna', adresy: ['anna@samorzad.ue.wroc.pl'], obszary: ['Juwenalia'], kategorie: [] }

  it('dodanie osoby ze Składu z adresami i obszarami', async () => {
    render(<ZespolSkrzynki zespol={[ANNA]} sklad={['Anna', 'Bartek']} zapisz={zapisz} trwa={false} />)
    fireEvent.change(screen.getByLabelText('Osoba'), { target: { value: 'Bartek' } })
    fireEvent.change(screen.getByLabelText('Adresy osoby'), { target: { value: 'bartek@samorzad.ue.wroc.pl, rps@samorzad.ue.wroc.pl' } })
    fireEvent.change(screen.getByLabelText('Obszary osoby'), { target: { value: 'Dydaktyka, ' } })
    await klik(screen.getByRole('button', { name: 'Dodaj osobę' }))
    expect(zapisz).toHaveBeenCalledWith(
      { zespol: [ANNA, { imie: 'Bartek', adresy: ['bartek@samorzad.ue.wroc.pl', 'rps@samorzad.ue.wroc.pl'], obszary: ['Dydaktyka'], kategorie: [] }] },
      expect.any(Function),
    )
  })

  it('usunięcie osoby; osoba spoza Składu oznaczona jako nieaktualna', async () => {
    render(<ZespolSkrzynki zespol={[ANNA]} sklad={['Bartek']} zapisz={zapisz} trwa={false} />)
    expect(within(screen.getByRole('list', { name: 'Zespół' })).getByText('nieaktualne')).toBeInTheDocument()
    await klik(screen.getByRole('button', { name: 'Usuń Anna' }))
    expect(zapisz).toHaveBeenCalledWith({ zespol: [] })
  })
})

describe('KlasyfikacjaSkrzynki', () => {
  it('edycja słów oferty zapisuje listę bez pustych linii', async () => {
    render(<KlasyfikacjaSkrzynki k={DOMYSLNA_KLASYFIKACJA} zapisz={zapisz} trwa={false} />)
    fireEvent.change(screen.getByLabelText('Słowa oferty'), { target: { value: 'oferta\n\n  sponsoring \n' } })
    await klik(screen.getByRole('button', { name: 'Zapisz reguły' }))
    expect(zapisz).toHaveBeenCalledWith({ klasyfikacja: expect.objectContaining({ slowaOferty: ['oferta', 'sponsoring'], progAdresatow: 5 }) })
  })
})

describe('DziennikDzialan', () => {
  const W = { id: 'd1', kiedy: Date.UTC(2026, 10, 23, 9), watek: 't1', rodzaj: 'etykieta', szczegoly: 'dodaj „CRM/4 Studenci i formularz”', powod: 'reguła 6-studenci', wynik: 'probnie' }

  it('pokazuje wpisy; tylko próbne i Pokaż więcej pytają serwer o właściwą stronę', async () => {
    klient.dzialania.mockResolvedValue({ dzialania: [W], nastepna: 'K1' })
    await act(async () => {
      render(<DziennikDzialan />)
    })
    expect(klient.dzialania).toHaveBeenLastCalledWith(false, null)
    expect(screen.getByRole('list', { name: 'Dziennik działań' })).toHaveTextContent('dodaj „CRM/4 Studenci i formularz”')
    expect(screen.getByRole('list', { name: 'Dziennik działań' })).toHaveTextContent('reguła 6-studenci')
    await klik(screen.getByRole('button', { name: 'Pokaż więcej' }))
    expect(klient.dzialania).toHaveBeenLastCalledWith(false, 'K1')
    await klik(screen.getByRole('checkbox', { name: 'tylko próbne' }))
    expect(klient.dzialania).toHaveBeenLastCalledWith(true, null)
  })
})

describe('ZgodnoscEtykiet', () => {
  it('liczby zgodności i rozbieżności z linkiem do wątku', async () => {
    klient.zgodnosc.mockResolvedValue({ zgodne: 61, razem: 71, rozbieznosci: [{ id: 't9', temat: 'Sala 2A', system: 'nieokreslona', gmail: ['uczelnia'] }] })
    await act(async () => {
      render(<ZgodnoscEtykiet email="kontakt@samorzad.ue.wroc.pl" />)
    })
    expect(screen.getByText('Zgodność z Twoimi etykietami: 61 z 71')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Sala 2A' })
    expect(link.getAttribute('href')).toContain('t9')
    expect(screen.getByRole('list', { name: 'Rozbieżności' })).toHaveTextContent('bez kategorii')
  })
})
