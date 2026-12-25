import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import type { StatystykiStrony } from '@/lib/strony/model'

// `dane.ts` ciągnie arkusz i Firestore - tu potrzebna jest tylko czysta `daneProjektu`.
const gasList = vi.hoisted(() => vi.fn())
vi.mock('@/lib/gas/client', () => ({ gasList }))
const admin = vi.hoisted(() => ({
  odprawaRef: vi.fn(), propozycjeRef: vi.fn(), semestrRef: vi.fn(), wydarzeniaRef: vi.fn(), ustawieniaRef: vi.fn(), komentarzeRef: vi.fn(),
}))
vi.mock('@/lib/firebase/admin', () => admin)
const skrzynka = vi.hoisted(() => ({ liczniki: vi.fn(), obrazSkrzynki: vi.fn(), czytajUstawienia: vi.fn() }))
vi.mock('@/lib/skrzynka/dane', () => skrzynka)
const dziennik = vi.hoisted(() => ({ czytajKsiege: vi.fn() }))
vi.mock('@/lib/dziennik/dane', () => dziennik)
const orbita = vi.hoisted(() => ({ czytajZadania: vi.fn() }))
vi.mock('@/lib/orbita/dane', () => orbita)
const gemini = vi.hoisted(() => ({ zapytajGemini: vi.fn() }))
vi.mock('@/lib/asystent/gemini', async (oryginal) => ({ ...(await oryginal<object>()), zapytajGemini: gemini.zapytajGemini }))

import { daneProjektu, odswiezOdpraweWTle, pobierzArkusz, pobierzObrazDziennika, pobierzObrazOrbity, pobierzObrazSkrzynki, pobierzPlaner } from '@/lib/asystent/dane'
import type { ZapisanaOdprawa } from '@/lib/asystent/odprawa'

describe('daneProjektu', () => {
  it('do obrazu idą tylko strony, które odpowiedziały', () => {
    const strona = { witryna: 'sc-domain:jwk26.pl' } as StatystykiStrony
    const d = daneProjektu(
      { rekrutacje: [], kohorty: [], punkty: [], projekty: [], czlonkowie: [], czasMs: 1, zawiodly: ['KPI'] },
      { wydarzenia: [], sesja: { wlaczony: false, od: null, przez: null }, sklad: [], propozycje: 0, ok: true },
      { id: '2026Z', nazwa: 'Z' },
      [],
      [{ ok: true, dane: strona }, { ok: false, witryna: 'x', nazwa: 'x', blad: 'inny', komunikat: '' }],
      null,
      null,
      null,
    )
    expect(d.strony).toEqual([strona])
    expect(d.braki).toEqual(['KPI'])
    expect(d.skrzynka).toBeNull()
    expect(d.dziennik).toBeNull()
    expect(d.orbita).toBeNull()
  })
})

describe('pobierzPlaner', () => {
  it('łączy bieżący semestr z następnym - na przełomie lutego i marca nic nie znika', async () => {
    const wydarzenie = (id: string) => ({ docs: [{ id, data: () => ({ tytul: id, kategoria: 'ZEBRANIA', rok: 2027, miesiac: 3, dzien: 2 }) }] })
    admin.wydarzeniaRef.mockImplementation((s: string) => ({ get: async () => wydarzenie(`w-${s}`) }))
    admin.semestrRef.mockImplementation((s: string) => ({ get: async () => ({ data: () => ({ trybWspolny: s === '2026L' }) }) }))
    admin.ustawieniaRef.mockReturnValue({ get: async () => ({ data: () => ({ osoby: ['Jula'] }) }) })
    admin.propozycjeRef.mockImplementation((s: string) => ({ count: () => ({ get: async () => ({ data: () => ({ count: s === '2026L' ? 2 : 0 }) }) }) }))
    const p = await pobierzPlaner('2026Z', 'owner')
    expect(p.wydarzenia.map((w) => w.id)).toEqual(['w-2026Z', 'w-2026L'])
    expect(p).toMatchObject({ ok: true, propozycje: 2, semestrPropozycji: '2026L', sklad: ['Jula'], sesja: { wlaczony: true } })
  })
})

describe('pobierzArkusz', () => {
  it('nazywa zakładki, których nie dało się odczytać - zero to nie to samo co brak danych', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    gasList.mockImplementation(async (t: string) => {
      if (t === 'kpi_punkty' || t === 'kohorty') throw new Error('zajęty')
      return []
    })
    const a = await pobierzArkusz()
    expect(a.zawiodly).toEqual(['Retencja', 'KPI'])
    expect(a.czasMs).not.toBeNull()
    expect(log).toHaveBeenCalledTimes(2)
    log.mockRestore()
  })
})

describe('pobierzObrazDziennika', () => {
  const DZIS = { rok: 2026, miesiac: 11, dzien: 19 }

  it('obowiązki z księgi w oknie 30 dni', async () => {
    dziennik.czytajKsiege.mockResolvedValue({ otwartaKadencjaId: 'k', kadencje: [], wpisy: [{
      id: 'c', dzial: 'cykl', kadencjaId: 'k', tytul: 'Sprawozdanie', tresc: '', utworzono: 1, zmieniono: 1, adnotacje: [],
      miesiac: 12, dzien: 1, wyprzedzenieTygodni: 0, obowiazkowe: true, rozlicza: ['RUSS'],
    }] })
    expect(await pobierzObrazDziennika(DZIS)).toEqual([{ tytul: 'Sprawozdanie', termin: '01.12.2026', przygotowaniaOd: '01.12.2026', obowiazkowe: true, rozlicza: ['RUSS'] }])
  })

  it('błąd odczytu księgi - null z logiem, bez wyjątku', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    dziennik.czytajKsiege.mockRejectedValue(new Error('firestore'))
    expect(await pobierzObrazDziennika(DZIS)).toBeNull()
    expect(log).toHaveBeenCalledWith('[asystent] dziennik:', expect.any(Error))
    log.mockRestore()
  })
})

describe('pobierzObrazOrbity', () => {
  it('błąd odczytu zadań - null z logiem, bez wyjątku', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    orbita.czytajZadania.mockRejectedValue(new Error('firestore'))
    expect(await pobierzObrazOrbity({ rok: 2026, miesiac: 11, dzien: 20 })).toBeNull()
    expect(log).toHaveBeenCalledWith('[asystent] orbita:', expect.any(Error))
    log.mockRestore()
  })

  it('zadania na obraz', async () => {
    orbita.czytajZadania.mockResolvedValue([])
    expect(await pobierzObrazOrbity({ rok: 2026, miesiac: 11, dzien: 20 })).toEqual({ dzis: [], podpowiedz: false, czekam: [] })
  })
})

describe('pobierzObrazSkrzynki', () => {
  beforeEach(() => skrzynka.czytajUstawienia.mockResolvedValue({ przelaczniki: { asystent: true } }))
  const OBRAZ = { liczby: { doOdpowiedzi: 1, poTerminie: 0, doPrzejrzenia: 0, czekaNaNich: 0, wToku: 0 }, poTerminie: [], aktywneOrganizacje: [] }

  it('liczniki z kokpitu albo pobrane na miejscu', async () => {
    skrzynka.obrazSkrzynki.mockResolvedValue(OBRAZ)
    const l = { stan: 'polaczona' }
    expect(await pobierzObrazSkrzynki(5, Promise.resolve(l as never))).toEqual(OBRAZ)
    expect(skrzynka.obrazSkrzynki).toHaveBeenLastCalledWith(5, l)
    expect(skrzynka.liczniki).not.toHaveBeenCalled()
    skrzynka.liczniki.mockResolvedValue(l)
    await pobierzObrazSkrzynki(6)
    expect(skrzynka.liczniki).toHaveBeenCalledWith(6)
  })

  it('asystent skrzynki wyłączony - sekcja null, bez liczników', async () => {
    skrzynka.czytajUstawienia.mockResolvedValueOnce({ przelaczniki: { asystent: false } })
    skrzynka.liczniki.mockClear()
    skrzynka.obrazSkrzynki.mockClear()
    expect(await pobierzObrazSkrzynki(8)).toBeNull()
    expect(skrzynka.obrazSkrzynki).not.toHaveBeenCalled()
  })

  it('błąd liczników - null zamiast wyjątku', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    skrzynka.liczniki.mockRejectedValueOnce(new Error('firestore'))
    expect(await pobierzObrazSkrzynki(7)).toBeNull()
  })
})

describe('odswiezOdpraweWTle - obraz skrzynki tylko przed możliwą nową odprawą', () => {
  const GODZINA = 3_600_000
  const TERAZ = new Date(Date.UTC(2026, 9, 20, 8))
  const zapisana = (wiek: number): ZapisanaOdprawa => ({
    slad: 'stary', dzien: 'x', utworzono: TERAZ.getTime() - wiek, model: 'm', odprawa: { podsumowanie: '', zagrozenia: [], dzis: [] },
  })
  const wejdz = (z: ZapisanaOdprawa | null, czasMs: number | null = 1, zawiodly: string[] = []) => {
    const obraz = vi.fn(async () => null)
    const p = odswiezOdpraweWTle({
      arkusz: Promise.resolve({ rekrutacje: [], kohorty: [], punkty: [], projekty: [], czlonkowie: [], czasMs, zawiodly }),
      planer: Promise.resolve({ wydarzenia: [], sesja: { wlaczony: false, od: null, przez: null }, sklad: [], propozycje: 0, ok: true }),
      zapisana: Promise.resolve(z),
      notatki: Promise.resolve([]),
      strony: Promise.resolve([]),
      skrzynka: obraz,
      dziennik: Promise.resolve(null),
      orbita: Promise.resolve(null),
      semestr: { id: '2026Z', nazwa: 'Z' },
      teraz: TERAZ,
    })
    return { p, obraz }
  }

  beforeEach(() => {
    vi.stubEnv('GEMINI_API_KEY', 'k')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    gemini.zapytajGemini.mockReset()
    // Gemini zawodzi - `odswiezOdpraweWTle` łapie błąd, a test sprawdza tylko, czy o niego pytano.
    gemini.zapytajGemini.mockImplementation(async () => {
      throw new Error('gemini')
    })
  })
  afterEach(() => vi.unstubAllEnvs())

  it('odprawa młodsza niż godzina - obraz nieliczony, Gemini niepytany', async () => {
    const w = wejdz(zapisana(GODZINA - 1))
    await w.p
    expect(w.obraz).not.toHaveBeenCalled()
    expect(gemini.zapytajGemini).not.toHaveBeenCalled()
  })

  it('bez klucza Gemini albo z pustym arkuszem - obraz nieliczony', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    const bezKlucza = wejdz(null)
    await bezKlucza.p
    expect(bezKlucza.obraz).not.toHaveBeenCalled()
    vi.stubEnv('GEMINI_API_KEY', 'k')
    const pustyArkusz = wejdz(null, null)
    await pustyArkusz.p
    expect(pustyArkusz.obraz).not.toHaveBeenCalled()
  })

  it('przy nieodczytanej zakładce nie nadpisuje dobrej odprawy dziurawą', async () => {
    const w = wejdz(null, 1, ['KPI'])
    await w.p
    expect(gemini.zapytajGemini).not.toHaveBeenCalled()
  })

  it('odprawa starsza niż godzina - obraz liczony raz, potem pytanie do Gemini', async () => {
    const w = wejdz(zapisana(GODZINA + 1))
    await w.p
    expect(w.obraz).toHaveBeenCalledTimes(1)
    expect(gemini.zapytajGemini).toHaveBeenCalledTimes(1)
  })
})
