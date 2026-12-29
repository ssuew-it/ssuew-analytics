import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMYSLNA_KLASYFIKACJA, DOMYSLNA_ZWROTKA, DOMYSLNE_PRZELACZNIKI } from '@/lib/skrzynka/domyslne'
import { PrzelacznikiSkrzynki } from '@/components/skrzynka/PrzelacznikiSkrzynki'
import { ZespolSkrzynki } from '@/components/skrzynka/ZespolSkrzynki'
import { KlasyfikacjaSkrzynki } from '@/components/skrzynka/KlasyfikacjaSkrzynki'
import { DziennikDzialan } from '@/components/skrzynka/DziennikDzialan'
import { ODSTEP_PARTII_MS, UzgodnienieEtykiet } from '@/components/skrzynka/UzgodnienieEtykiet'
import { PRZERWA_LIMITU_MS } from '@/components/skrzynka/ImportSkrzynki'
import { ZwrotkaSkrzynki } from '@/components/skrzynka/ZwrotkaSkrzynki'
import { ZgodnoscEtykiet } from '@/components/skrzynka/ZgodnoscEtykiet'

const klient = { dzialania: vi.fn(), zgodnosc: vi.fn(), doUzgodnienia: vi.fn(), raportUzgodnienia: vi.fn(), uzgodnij: vi.fn() }
vi.mock('@/lib/skrzynka/klient', () => ({
  klientSkrzynki: {
    dzialania: (...a: unknown[]) => klient.dzialania(...a),
    zgodnosc: (...a: unknown[]) => klient.zgodnosc(...a),
    doUzgodnienia: () => klient.doUzgodnienia(),
    raportUzgodnienia: (...a: unknown[]) => klient.raportUzgodnienia(...a),
    uzgodnij: (...a: unknown[]) => klient.uzgodnij(...a),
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
  it('kliknięcie Tryb próbny zapisuje sam ten przełącznik; bez zgody etykiety, zwrotka i szkice nieaktywne', async () => {
    render(<PrzelacznikiSkrzynki p={DOMYSLNE_PRZELACZNIKI} zapisz={zapisz} trwa={false} />)
    expect(screen.getByRole('checkbox', { name: 'Tryb próbny' })).toBeChecked()
    await klik(screen.getByRole('checkbox', { name: 'Tryb próbny' }))
    expect(zapisz).toHaveBeenCalledWith({ przelaczniki: { trybProbny: false } })
    for (const n of ['Etykiety w Gmailu', 'Autozwrotka', 'Szkice w Gmailu']) expect(screen.getByRole('checkbox', { name: n })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Pozwól na zmiany w Gmailu' })).toHaveAttribute('href', '/api/skrzynka/zmiany')
  })

  it('po zgodzie i zatwierdzeniu wszystko da się włączyć; włączone da się wyłączyć nawet bez zgody', () => {
    const { rerender } = render(<PrzelacznikiSkrzynki p={DOMYSLNE_PRZELACZNIKI} zapisz={zapisz} trwa={false} zgodaZmian zwrotkaGotowa />)
    for (const n of ['Etykiety w Gmailu', 'Autozwrotka', 'Szkice w Gmailu']) expect(screen.getByRole('checkbox', { name: n })).toBeEnabled()
    rerender(<PrzelacznikiSkrzynki p={{ ...DOMYSLNE_PRZELACZNIKI, etykiety: true }} zapisz={zapisz} trwa={false} />)
    expect(screen.getByRole('checkbox', { name: 'Etykiety w Gmailu' })).toBeEnabled()
  })
})

describe('ZwrotkaSkrzynki', () => {
  const pokaz = (n: object = {}) => render(<ZwrotkaSkrzynki z={{ ...DOMYSLNA_ZWROTKA, ...n }} stopka="SSUEW" stopkaHtml="" zapisz={zapisz} trwa={false} />)

  it('zatwierdzić można tylko zapisaną treść z linkiem', async () => {
    pokaz({ linkRodo: '' })
    expect(screen.getByRole('button', { name: 'Zatwierdzam treść' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Link RODO'), { target: { value: 'https://a.pl/rodo' } })
    expect(screen.getByText('Najpierw zapisz zmiany.')).toBeInTheDocument()
    await klik(screen.getByRole('button', { name: 'Zapisz zwrotkę' }))
    expect(zapisz).toHaveBeenCalledWith({ zwrotka: expect.objectContaining({ linkRodo: 'https://a.pl/rodo', limitDzienny: 200 }) })
  })

  it('zatwierdzenie to osobny zapis; podgląd pokazuje wybraną wersję', async () => {
    pokaz({ linkRodo: 'https://a.pl/rodo' })
    await klik(screen.getByRole('button', { name: 'Zatwierdzam treść' }))
    expect(zapisz).toHaveBeenCalledWith({ zwrotka: { zatwierdzona: true } })
    fireEvent.change(screen.getByLabelText('Podgląd: język'), { target: { value: 'en' } })
    expect(screen.getByTitle('Podgląd autozwrotki').getAttribute('srcdoc')).toContain('thank you for your message')
  })
})

describe('UzgodnienieEtykiet', () => {
  const P = [1, 2].map((n) => ({ id: `t${n}`, temat: `Sprawa ${n}`, status: 'do-odpowiedzi' as const, zmiany: 'dodaj „DO ODPOWIEDZI”' }))

  it('raport bez włączonych etykiet - zastosować się nie da', async () => {
    klient.doUzgodnienia.mockResolvedValue({ ids: ['t1', 't2', 't3'] })
    klient.raportUzgodnienia.mockResolvedValue({ pozycje: P })
    render(<UzgodnienieEtykiet email="k@x" wlaczone={false} />)
    await klik(screen.getByRole('button', { name: 'Pokaż raport' }))
    expect(screen.getByText('Do zmiany: 2 z 3 wątków')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Zastosuj w Gmailu (2)' })).toBeDisabled()
  })

  it('stosuje tylko zaznaczone, po potwierdzeniu, i sprawdza jeszcze raz', async () => {
    const pytanie = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
    klient.doUzgodnienia.mockResolvedValue({ ids: ['t1', 't2'] })
    klient.raportUzgodnienia.mockResolvedValueOnce({ pozycje: P }).mockResolvedValue({ pozycje: [] })
    klient.uzgodnij.mockResolvedValue({ sprawdzone: 1 })
    render(<UzgodnienieEtykiet email="k@x" wlaczone />)
    await klik(screen.getByRole('button', { name: 'Pokaż raport' }))
    await klik(screen.getByRole('checkbox', { name: 'Zmień: Sprawa 2' }))
    await klik(screen.getByRole('button', { name: 'Zastosuj w Gmailu (1)' }))
    expect(klient.uzgodnij).not.toHaveBeenCalled()
    await klik(screen.getByRole('button', { name: 'Zastosuj w Gmailu (1)' }))
    expect(klient.uzgodnij.mock.calls).toEqual([[['t1']]])
    expect(screen.getByText('Wszystko się zgadza (2 wątków).')).toBeInTheDocument()
    pytanie.mockRestore()
  })

  describe('tempo Gmaila', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())
    const minelo = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
    const limit = () => Object.assign(new Error('Gmail chwilowo ogranicza tempo.'), { status: 429 })
    const ids = Array.from({ length: 45 }, (_, i) => `t${i}`)

    it('duża skrzynka idzie partiami z przerwą, a po limicie wznawia tę samą partię', async () => {
      klient.doUzgodnienia.mockResolvedValue({ ids })
      klient.raportUzgodnienia.mockResolvedValueOnce({ pozycje: [P[0]] }).mockRejectedValueOnce(limit()).mockResolvedValue({ pozycje: [] })
      render(<UzgodnienieEtykiet email="k@x" wlaczone={false} />)
      await klik(screen.getByRole('button', { name: 'Pokaż raport' }))
      expect(klient.raportUzgodnienia).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('status')).toHaveTextContent('Sprawdzone wątki: 20 z 45')
      await minelo(ODSTEP_PARTII_MS)
      expect(screen.getByRole('status')).toHaveTextContent('wznowię za minutę')
      expect(screen.queryByRole('alert')).toBeNull()
      await minelo(PRZERWA_LIMITU_MS)
      await minelo(ODSTEP_PARTII_MS)
      expect(klient.raportUzgodnienia.mock.calls.map(([x]) => [x[0], x.length])).toEqual([['t0', 20], ['t20', 20], ['t20', 20], ['t40', 5]])
      expect(screen.getByText('Do zmiany: 1 z 45 wątków')).toBeInTheDocument()
    })

    it('gdy limit nie puszcza, poddaje się i mówi o tym', async () => {
      klient.doUzgodnienia.mockResolvedValue({ ids })
      klient.raportUzgodnienia.mockRejectedValue(limit())
      render(<UzgodnienieEtykiet email="k@x" wlaczone={false} />)
      await klik(screen.getByRole('button', { name: 'Pokaż raport' }))
      await minelo(5 * PRZERWA_LIMITU_MS)
      expect(screen.getByRole('alert')).toHaveTextContent('ogranicza tempo')
      expect(klient.raportUzgodnienia).toHaveBeenCalledTimes(4)
    })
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
