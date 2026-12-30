import { describe, it, expect } from 'vitest'
import { zbudujKontekst, type DaneProjektu } from '@/lib/asystent/kontekst'
import { POLA_DOMYSLNE, type Wydarzenie } from '@/lib/planer/typy'
import type { StatystykiStrony } from '@/lib/strony/model'

const DZIS = { rok: 2026, miesiac: 10, dzien: 2 }

function w(nadpisz: Partial<Wydarzenie>): Wydarzenie {
  return {
    id: 'x', tytul: 'A', kategoria: 'ZEBRANIA', rok: 2026, miesiac: 10, dzien: 5,
    godzina: null, sala: null, osoby: [], ...POLA_DOMYSLNE, ...nadpisz,
  }
}

function dane(nadpisz: Partial<DaneProjektu> = {}): DaneProjektu {
  return {
    rekrutacje: [], kohorty: [], punkty: [], projekty: [], czlonkowie: [],
    semestr: { id: '2026Z', nazwa: 'Zimowy 2026/2027' },
    wydarzenia: [], sesja: { wlaczony: false, od: null, przez: null }, sklad: [], propozycje: 0, notatki: [], strony: [], skrzynka: null, dziennik: null, orbita: null, braki: [],
    ...nadpisz,
  }
}

describe('zbudujKontekst', () => {
  it('ten sam stan danych daje ten sam obraz', () => {
    const d = dane({ wydarzenia: [w({ id: 'a', tytul: 'Zebranie' })] })
    expect(zbudujKontekst(d, DZIS)).toEqual(zbudujKontekst(d, DZIS))
  })

  it('mówi modelowi, czego nie udało się odczytać', () => {
    expect(zbudujKontekst(dane({ braki: ['KPI'] }), DZIS).nieodczytane).toEqual(['KPI'])
  })

  it('bez danych - puste sekcje, nie wyjątek', () => {
    const k = zbudujKontekst(dane(), DZIS)
    expect(k.kpi).toEqual([])
    expect(k.projekty).toBeNull()
    expect(k.planer.wydarzenia).toEqual([])
    expect(k.meta).toEqual({ data: '02.10.2026', dzienTygodnia: 'piątek' })
  })

  it('Planer: tylko 21 dni od dziś, także wielodniowe zaczęte wcześniej', () => {
    const k = zbudujKontekst(dane({
      wydarzenia: [
        w({ id: 'dzis', tytul: 'Dziś', dzien: 2, godzina: '18:00' }),
        w({ id: 'za-daleko', tytul: 'Za daleko', dzien: 30 }),
        w({ id: 'wczoraj', tytul: 'Minione', dzien: 1 }),
        w({ id: 'wyjazd', tytul: 'Wyjazd', dzien: 30, miesiac: 9, dni: 4 }),
      ],
    }), DZIS)
    expect(k.planer.wydarzenia.map((x) => x.tytul)).toEqual(['Wyjazd', 'Dziś'])
  })

  it('KPI: ostatnia wartość, rok do roku i kierunek', () => {
    const k = zbudujKontekst(dane({
      punkty: [
        { id: '1', kategoria: 'SKS', nazwa: 'Listopad', okres: '2024/2025', wartosc: 50, created_at: '' },
        { id: '2', kategoria: 'SKS', nazwa: 'Listopad', okres: '2025/2026', wartosc: 30, created_at: '' },
      ],
    }), DZIS)
    expect(k.kpi[0]).toMatchObject({ nazwa: 'Listopad', wartosc: 30, zmianaRr: '-40%', kierunek: 'spadek' })
  })

  it('KPI: wartość przed i po, a ranking spadków bez drobnicy, od największego', () => {
    const para = (nazwa: string, przed: number, po: number) => [
      { id: `${nazwa}1`, kategoria: 'K', nazwa, okres: '2024/2025', wartosc: przed, created_at: '' },
      { id: `${nazwa}2`, kategoria: 'K', nazwa, okres: '2025/2026', wartosc: po, created_at: '' },
    ]
    const k = zbudujKontekst(dane({ punkty: [...para('Ankieta', 47, 28), ...para('Koordynatorzy', 2, 1), ...para('Bal', 100, 40), ...para('Gala', 10, 30)] }), DZIS)
    expect(k.kpi.find((x) => x.nazwa === 'Ankieta')).toMatchObject({ poprzednia: 47, wartosc: 28, roznica: -19, malaLiczba: false })
    expect(k.kpi.find((x) => x.nazwa === 'Koordynatorzy')).toMatchObject({ malaLiczba: true })
    expect(k.rankingKpi.spadki).toEqual(['K: Bal, 100 -> 40 (-60%)', 'K: Ankieta, 47 -> 28 (-40%)'])
    expect(k.rankingKpi.wzrosty).toEqual(['K: Gala, 10 -> 30 (+200%)'])
  })

  it('Planer: koniec wydarzenia i liczba dni policzone, trwające nazwane', () => {
    const k = zbudujKontekst(dane({ wydarzenia: [w({ id: 'a', dzien: 5, dni: 3 }), w({ id: 'b', dzien: 1, dni: 4 }), w({ id: 'c', dzien: 3 })] }), DZIS)
    expect(k.planer.wydarzenia.map((x) => [x.data, x.do, x.kiedy])).toEqual([
      ['01.10.2026', '04.10.2026', 'trwa'], ['03.10.2026', '03.10.2026', 'jutro'], ['05.10.2026', '07.10.2026', 'za 3 dni'],
    ])
  })

  it('rekrutacje: sezon i zmiana tylko wobec poprzedniej edycji tego samego sezonu', () => {
    const r = (edycja: string, sezon: 'jesien' | 'wiosna', rok: number, zgloszenia: number) =>
      ({ id: edycja, edycja, sezon, rok, zgloszenia, przyjeci: 10, created_at: '' })
    const k = zbudujKontekst(dane({
      rekrutacje: [r("J'25", 'jesien', 2025, 60), r("W'25", 'wiosna', 2025, 31), r("W'26", 'wiosna', 2026, 18), r("J'24", 'jesien', 2024, 50)],
    }), DZIS)
    expect(k.rekrutacje.map((x) => [x.edycja, x.sezon, x.zmianaWSezonie])).toEqual([
      ["J'24", 'jesień', null],
      ["W'25", 'wiosna', null],
      ["J'25", 'jesień', '+20%'],
      ["W'26", 'wiosna', '-42%'],
    ])
  })

  it('skrzynka: obraz bez zmian; niepołączona - null', () => {
    const skrzynka = {
      liczby: { doOdpowiedzi: 3, poTerminie: 1, doPrzejrzenia: 0, czekaNaNich: 2, wToku: 1 },
      poTerminie: [{ temat: 'Sponsoring', organizacja: 'firma.pl', dniCzekania: 6 }],
      aktywneOrganizacje: [{ nazwa: 'Uniwersytet Ekonomiczny', domena: 'ue.wroc.pl', sprawy: 2 }],
    }
    expect(zbudujKontekst(dane({ skrzynka }), DZIS).skrzynka).toEqual(skrzynka)
    expect(zbudujKontekst(dane(), DZIS).skrzynka).toBeNull()
  })

  it('notatki trafiają do obrazu jako pewne ustalenia', () => {
    const k = zbudujKontekst(dane({ notatki: ['Zebrania zarządu w środy'] }), DZIS)
    expect(k.notatki).toEqual(['Zebrania zarządu w środy'])
  })

  it('strony: liczby, zmiana w procentach, alert i 3 najlepsze zapytania', () => {
    const strona: StatystykiStrony = {
      witryna: 'sc-domain:jwk26.pl', nazwa: 'jwk26.pl', okres: { od: '2026-09-01', do: '2026-09-28' },
      biezace: { klikniecia: 60, wyswietlenia: 2000, ctr: 0.03, pozycja: 7.26 },
      poprzednie: { klikniecia: 100, wyswietlenia: 2000, ctr: 0.05, pozycja: 8.1 },
      zmiana: { klikniecia: -0.4, wyswietlenia: 0 }, dzienne: [],
      zapytania: ['jwk', 'jwk 2026', 'juwenalia', 'czwarte'].map((tekst) => ({ tekst, klikniecia: 1, wyswietlenia: 1, pozycja: 1 })),
      podstrony: [], alert: true,
    }
    expect(zbudujKontekst(dane({ strony: [strona] }), DZIS).strony).toEqual([{
      strona: 'jwk26.pl', okres: '2026-09-01 - 2026-09-28', klikniecia: 60, wyswietlenia: 2000,
      sredniaPozycja: 7.3, zmianaKlikniecProc: -40, alertSpadku: true, sezonowa: false, topZapytania: ['jwk', 'jwk 2026', 'juwenalia'],
    }])
  })

  it('członkowie liczeni po statusach w kohortach', () => {
    const k = zbudujKontekst(dane({
      czlonkowie: [
        { id: '1', kohorta_edycja: "J'25", imie_nazwisko: 'A', status: 'aktywny', aktywnosc: [], created_at: '' },
        { id: '2', kohorta_edycja: "J'25", imie_nazwisko: 'B', status: 'aktywny', aktywnosc: [], created_at: '' },
        { id: '3', kohorta_edycja: "J'25", imie_nazwisko: 'C', status: 'nieaktywny', aktywnosc: [], created_at: '' },
      ],
    }), DZIS)
    expect(k.czlonkowie).toEqual([{ kohorta: "J'25", statusy: { aktywny: 2, nieaktywny: 1 } }])
  })

  it('dziennik: obowiązki z kalendarza pracy przechodzą bez zmian; null zostaje null', () => {
    const poz = [{ tytul: 'Sprawozdanie', termin: '15.12.2026', przygotowaniaOd: '01.12.2026', obowiazkowe: true, rozlicza: ['KR'] }]
    expect(zbudujKontekst(dane({ dziennik: poz }), { rok: 2026, miesiac: 11, dzien: 19 }).dziennik).toEqual(poz)
    expect(zbudujKontekst(dane(), { rok: 2026, miesiac: 11, dzien: 19 }).dziennik).toBeNull()
  })

  it('orbita: etapy na dziś przechodzą bez zmian; null zostaje null', () => {
    const o = { dzis: [{ zadanie: 'Zarządzenie', etap: 'Koncepcja', zapasDni: 0, termin: '20.12.2026' }], podpowiedz: false, czekam: [] }
    expect(zbudujKontekst(dane({ orbita: o }), { rok: 2026, miesiac: 11, dzien: 20 }).orbita).toEqual(o)
    expect(zbudujKontekst(dane(), { rok: 2026, miesiac: 11, dzien: 20 }).orbita).toBeNull()
  })
})
