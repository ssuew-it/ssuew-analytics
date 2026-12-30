import { PUSTE_POLA_SPRAWY } from '@/lib/skrzynka/domyslne'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { WidokSprawy } from '@/components/skrzynka/WidokSprawy'
import type { Sprawa, SzczegolySprawy } from '@/lib/skrzynka/typy'

const klient = { sprawa: vi.fn(), zmien: vi.fn(), odpowiedz: vi.fn(), asystent: vi.fn() }
vi.mock('@/lib/skrzynka/klient', () => ({
  klientSkrzynki: {
    sprawa: (...a: unknown[]) => klient.sprawa(...a),
    zmien: (...a: unknown[]) => klient.zmien(...a),
    odpowiedz: (...a: unknown[]) => klient.odpowiedz(...a),
    asystent: (...a: unknown[]) => klient.asystent(...a),
  },
}))

const EMAIL = 'kontakt@samorzad.ue.wroc.pl'
const S = (n: Partial<Sprawa> = {}): Sprawa => ({ ...PUSTE_POLA_SPRAWY,
  id: 't1', temat: 'Sponsoring Juwenaliów', status: 'do-odpowiedzi', oczekujeOd: 100, nowa: false, kontakt: 'anna@firma.pl', organizacja: 'firma.pl',
  ostatnia: { kiedy: 100, kierunek: 'oni', fragment: '' }, wiadomosci: 2, przypisana: null, kategoriaGmail: null, zmieniono: 1, ...n,
})
const D = (n: Partial<Sprawa> = {}): SzczegolySprawy => ({
  sprawa: S(n),
  wiadomosci: [
    {
      id: 'm1', kiedy: Date.UTC(2026, 9, 1, 8), od: { email: 'anna@firma.pl', imie: 'Anna' }, do: [], temat: 'Sponsoring Juwenaliów',
      tekst: 'tekst', html: '<p>Oferta</p><script>alert(1)</script>',
      zalaczniki: [{ id: 'A1', wiadomoscId: 'm1', nazwa: 'Oferta.pdf', typ: 'application/pdf', rozmiar: 120_000 }],
    },
    { id: 'm2', kiedy: Date.UTC(2026, 9, 2, 8), od: { email: EMAIL, imie: '' }, do: [], temat: 'Re: Sponsoring', tekst: 'Dziękujemy, wrócimy z odpowiedzią.', html: null, zalaczniki: [] },
  ],
  adresat: 'anna@firma.pl',
  stopka: '-- \nSamorząd Studentów UEW',
  stopkaHtml: '',
  asystent: true,
  wOrbicie: false,
})

async function widok(d: SzczegolySprawy = D()) {
  klient.sprawa.mockResolvedValue(d)
  const onZmiana = vi.fn()
  const onZamknij = vi.fn()
  await act(async () => {
    render(<WidokSprawy id="t1" sklad={['Jula', 'Kuba']} email={EMAIL} onZmiana={onZmiana} onZamknij={onZamknij} />)
  })
  return { onZmiana, onZamknij }
}

beforeEach(() => Object.values(klient).forEach((f) => f.mockReset()))

describe('WidokSprawy', () => {
  it('kategoria: zmiana wysyła PATCH; podpis mówi, kto ją ustalił', async () => {
    await widok(D({ kategoria: 'studenci', regula: '6-studenci' }))
    expect(screen.getByText('ustalona przez: reguła 6-studenci')).toBeInTheDocument()
    klient.zmien.mockResolvedValue(S({ kategoria: 'promocja', kategoriaReczna: true, regula: 'reczna' }))
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Kategoria'), { target: { value: 'promocja' } })
    })
    expect(klient.zmien).toHaveBeenCalledWith('t1', { kategoria: 'promocja' })
    expect(screen.getByText('ustawiona ręcznie')).toBeInTheDocument()
  })

  it('„Weź do Orbity” prowadzi do nowego zadania', async () => {
    await widok()
    expect(screen.getByRole('link', { name: 'Weź do Orbity' })).toHaveAttribute('href', '/orbita?zeSkrzynki=t1')
  })
  it('sprawa już w Orbicie nie daje się wziąć drugi raz', async () => {
    await widok({ ...D(), wOrbicie: true })
    expect(screen.queryByRole('link', { name: 'Weź do Orbity' })).toBeNull()
    expect(screen.getByRole('link', { name: 'w Orbicie' })).toHaveAttribute('href', '/orbita?widok=lista')
  })

  it('karta: przekazanie z liczbą dni, pilne i formularz bez adresu', async () => {
    await widok(D({
      status: 'w-toku', priorytet: 'wysoki', formularzBezAdresu: true, przypisana: 'Anna', przypisanaZrodlo: 'auto',
      przekazanie: { osoba: 'Anna', od: Date.now() - 3 * 86_400_000 - 1000 },
    }))
    expect(screen.getByText('u: Anna, od 3 dni')).toBeInTheDocument()
    expect(screen.getByText('pilne')).toBeInTheDocument()
    expect(screen.getByText('formularz bez adresu')).toBeInTheDocument()
  })

  it('asystent wyłączony: Streść i Szkic odpowiedzi nieaktywne z wyjaśnieniem', async () => {
    await widok({ ...D(), asystent: false })
    const strescz = screen.getByRole('button', { name: 'Streść' })
    expect(strescz).toBeDisabled()
    expect(strescz).toHaveAttribute('title', 'Asystent wyłączony w Ustawieniach')
    const szkic = screen.getByRole('button', { name: 'Szkic odpowiedzi' })
    expect(szkic).toBeDisabled()
    expect(szkic).toHaveAttribute('title', 'Asystent wyłączony w Ustawieniach')
  })

  it('nagłówek, link do Gmaila, wiadomości: HTML w izolowanej ramce, tekst jako tekst, załącznik do pobrania', async () => {
    await widok()
    expect(klient.sprawa).toHaveBeenCalledWith('t1')
    expect(screen.getByRole('heading', { name: 'Sponsoring Juwenaliów' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Otwórz w Gmailu' })).toHaveAttribute('href', 'https://mail.google.com/mail/?authuser=kontakt%40samorzad.ue.wroc.pl#all/t1')
    const ramka = screen.getByTitle(/Treść/)
    expect(ramka.getAttribute('sandbox')).toBe('allow-same-origin allow-popups allow-popups-to-escape-sandbox')
    expect(ramka.getAttribute('srcdoc')).toContain("default-src 'none'")
    expect(ramka.getAttribute('srcdoc')).not.toContain('<script')
    expect(screen.getByText('Dziękujemy, wrócimy z odpowiedzią.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Oferta\.pdf · 117 KB/ })).toHaveAttribute('href', '/api/skrzynka/sprawy/t1/zalacznik/A1?w=m1&nazwa=Oferta.pdf&typ=application%2Fpdf')
  })

  it('zmiana statusu i przypisanie - zapis i powiadomienie rodzica', async () => {
    const { onZmiana } = await widok()
    klient.zmien.mockResolvedValueOnce(S({ status: 'w-toku', oczekujeOd: null }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'W toku' }))
    })
    expect(klient.zmien).toHaveBeenLastCalledWith('t1', { status: 'w-toku' })
    expect(onZmiana).toHaveBeenCalledWith(expect.objectContaining({ status: 'w-toku' }))
    expect(screen.queryByRole('button', { name: 'W toku' })).toBeNull()
    klient.zmien.mockResolvedValueOnce(S({ status: 'w-toku', oczekujeOd: null, przypisana: 'Jula' }))
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Przypisz'), { target: { value: 'Jula' } })
    })
    expect(klient.zmien).toHaveBeenLastCalledWith('t1', { przypisana: 'Jula' })
  })

  it('pomiń zawsze: tylko po potwierdzeniu, które nazywa adres albo domenę', async () => {
    await widok()
    const potwierdz = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    fireEvent.click(screen.getByRole('button', { name: 'Pomiń zawsze ten adres' }))
    expect(potwierdz).toHaveBeenLastCalledWith(expect.stringContaining('anna@firma.pl'))
    expect(klient.zmien).not.toHaveBeenCalled()
    potwierdz.mockReturnValueOnce(true)
    klient.zmien.mockResolvedValueOnce(S({ status: 'pominieta', oczekujeOd: null }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Pomiń zawsze domenę firma.pl' }))
    })
    expect(potwierdz).toHaveBeenLastCalledWith(expect.stringContaining('@firma.pl'))
    expect(klient.zmien).toHaveBeenLastCalledWith('t1', { pomin: 'domena' })
    potwierdz.mockRestore()
  })

  it('załącznik ponad limit funkcji - link do wątku w Gmailu zamiast pobrania', async () => {
    const d = D()
    d.wiadomosci[0].zalaczniki = [{ id: 'A2', wiadomoscId: 'm1', nazwa: 'Skan.pdf', typ: 'application/pdf', rozmiar: 8_000_000 }]
    await widok(d)
    const l = screen.getByRole('link', { name: /Skan\.pdf · 7,6 MB/ })
    expect(l).toHaveAttribute('href', 'https://mail.google.com/mail/?authuser=kontakt%40samorzad.ue.wroc.pl#all/t1')
    expect(l).toHaveTextContent('w Gmailu')
  })

  it('obrazek wklejony w treść (stopka) nie udaje załącznika; niewykorzystany w treści zostaje na liście', async () => {
    const d = D()
    d.wiadomosci[0].html = '<p>Oferta</p><img src="cid:logo@x">'
    d.wiadomosci[0].zalaczniki = [
      { id: 'A3', wiadomoscId: 'm1', nazwa: 'image001.png', typ: 'image/png', rozmiar: 4_000, cid: 'logo@x' },
      { id: 'A4', wiadomoscId: 'm1', nazwa: 'plakat.png', typ: 'image/png', rozmiar: 90_000, cid: 'plakat' },
    ]
    await widok(d)
    expect(screen.queryByRole('link', { name: /image001\.png/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /plakat\.png/ })).toBeInTheDocument()
  })

  it('wątek usunięty w Gmailu - komunikat, akcje dalej dostępne', async () => {
    await widok({ ...D(), wiadomosci: [] })
    expect(screen.getByText(/nie ma już w Gmailu/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Załatwione' })).toBeInTheDocument()
  })

  it('nadawca z gmail.com - bez pomijania domeny', async () => {
    await widok(D({ kontakt: 'ktos@gmail.com', organizacja: null }))
    expect(screen.getByRole('button', { name: 'Pomiń zawsze ten adres' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Pomiń zawsze domenę/ })).toBeNull()
  })

  it('odpowiedź: okno pod wątkiem; po wysyłce rodzic dostaje sprawę, a wątek wczytuje się jeszcze raz', async () => {
    const { onZmiana } = await widok()
    expect(screen.getByRole('region', { name: 'Odpowiedź' })).toHaveTextContent('Do: anna@firma.pl')
    expect(screen.getByLabelText('Stopka')).toHaveTextContent('Samorząd Studentów UEW')
    klient.odpowiedz.mockResolvedValueOnce(S({ status: 'czeka-na-nich', oczekujeOd: null }))
    fireEvent.change(screen.getByLabelText('Treść odpowiedzi'), { target: { value: 'Dziękujemy' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Wyślij' }))
    })
    expect(klient.odpowiedz).toHaveBeenCalledWith('t1', 'Dziękujemy', [])
    expect(onZmiana).toHaveBeenCalledWith(expect.objectContaining({ status: 'czeka-na-nich' }))
    expect(klient.sprawa).toHaveBeenCalledTimes(2)
  })

  it('wątek usunięty w Gmailu - bez okna odpowiedzi', async () => {
    await widok({ ...D(), wiadomosci: [], adresat: null })
    expect(screen.queryByRole('region', { name: 'Odpowiedź' })).toBeNull()
  })

  it('Streść: streszczenie D.E.C.K. nad wątkiem dopiero po kliknięciu; błąd widoczny', async () => {
    await widok()
    expect(klient.asystent).not.toHaveBeenCalled()
    klient.asystent.mockResolvedValueOnce({ tekst: '- Firma proponuje sponsoring.\n- Czekają na odpowiedź do piątku.' })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Streść' }))
    })
    expect(klient.asystent).toHaveBeenCalledWith('t1', 'strescz')
    expect(screen.getByRole('region', { name: 'Streszczenie D.E.C.K.' })).toHaveTextContent('Czekają na odpowiedź do piątku.')
    klient.asystent.mockRejectedValueOnce(new Error('Asystent nie odpowiedział - spróbuj ponownie.'))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Streść' }))
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Asystent nie odpowiedział')
  })

  it('przypisana osoba spoza Składu dalej widoczna w wyborze', async () => {
    await widok(D({ przypisana: 'Ola' }))
    expect(screen.getByLabelText('Przypisz')).toHaveValue('Ola')
    expect(screen.getByRole('option', { name: 'Ola (poza Składem)' })).toBeInTheDocument()
  })

  it('błąd wczytania i powrót do listy', async () => {
    klient.sprawa.mockRejectedValue(new Error('Skrzynka jest rozłączona - połącz ją ponownie.'))
    const onZamknij = vi.fn()
    await act(async () => {
      render(<WidokSprawy id="t1" sklad={[]} email={EMAIL} onZmiana={vi.fn()} onZamknij={onZamknij} />)
    })
    expect(screen.getByRole('alert')).toHaveTextContent('rozłączona')
    fireEvent.click(screen.getByRole('button', { name: '← Lista' }))
    expect(onZamknij).toHaveBeenCalled()
  })
})
