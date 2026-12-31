import { describe, it, expect } from 'vitest'
import { POLA_DOMYSLNE, type Wydarzenie } from '@/lib/planer/typy'
import type { Rekrutacja } from '@/types'
import type { Zadanie } from '@/lib/orbita/typy'
import type { Ksiega, WpisCyklu } from '@/lib/dziennik/typy'
import { brakiAnalityki, zbierzNaDzis, type ZrodlaNaDzis } from './lista'

const DZIS = { rok: 2026, miesiac: 12, dzien: 25 }
const TERAZ = Date.UTC(2026, 11, 25, 6)
const DZIEN = 86_400_000

const rekrutacja = (sezon: 'jesien' | 'wiosna', rok: number): Rekrutacja =>
  ({ id: `${sezon}${rok}`, edycja: 'x', sezon, rok, zgloszenia: 100, przyjeci: 40, created_at: '' })
const kpi = (okres: string) => ({ id: okres, kategoria: 'SKS', nazwa: 'Październik', okres, wartosc: 10, created_at: '' })
const PELNY = {
  rekrutacje: [rekrutacja('jesien', 2026)], kohorty: [], punkty: [kpi('2026/2027')],
  projekty: [{}] as never, czlonkowie: [{}] as never, czasMs: 1, zawiodly: [] as string[],
}
const spokoj = (n: Partial<ZrodlaNaDzis> = {}): ZrodlaNaDzis => ({
  dzis: DZIS,
  teraz: TERAZ,
  arkusz: PELNY,
  planer: { wydarzenia: [], sesja: { wlaczony: false, od: null, przez: null }, sklad: [], propozycje: 0, ok: true },
  skrzynka: { stan: 'polaczona', watchWygasa: TERAZ + 6 * DZIEN, ostatniaSynchronizacja: TERAZ - 3_600_000, poTerminie: 0, sprawy: [] },
  dziennik: { otwartaKadencjaId: 'k', kadencje: [], wpisy: [] },
  orbita: [],
  strony: [],
  ...n,
})

const etap = (n: object) => ({
  id: 'e1', nazwa: 'Koncepcja', rodzaj: 'praca', cel: '', zacznijOd: '', materialy: '', gotoweGdy: '', dni: 5,
  czekaNa: [], czekamDo: null, zamkniety: null, wynik: '', ...n,
})
const zadanie = (n: object = {}) =>
  ({ id: 'z1', tytul: 'Zarządzenie', kontekst: '', termin: '2026-12-28', zrodlo: null, etapy: [etap({})], utworzono: 0, zmieniono: 0, zamkniete: null, ...n }) as Zadanie
const cykl = (n: Partial<WpisCyklu> = {}) =>
  ({ id: 'w1', kadencjaId: 'k', tytul: 'Sprawozdanie', tresc: '', utworzono: 0, zmieniono: 0, adnotacje: [], dzial: 'cykl', miesiac: 12, dzien: 27, wyprzedzenieTygodni: 2, obowiazkowe: true, rozlicza: ['KR'], ...n }) as WpisCyklu
const ksiega = (...wpisy: WpisCyklu[]): Ksiega => ({ otwartaKadencjaId: 'k', kadencje: [], wpisy })

describe('zbierzNaDzis', () => {
  it('gdy nic nie czeka, lista jest pusta', () => {
    expect(zbierzNaDzis(spokoj())).toEqual([])
  })

  it('nabór po terminie bez wyniku przypomina o sobie, a przedłużony milczy', () => {
    const n = { id: 'n1', funkcja: 'koordynator', projekt: 'Gala', obszar: '', rok: '2026/2027', terminy: '2026-12-24', status: 'trwa', created_at: '' } as const
    expect(zbierzNaDzis(spokoj({ arkusz: { ...PELNY, nabory: [n] } }))).toEqual([
      { id: 'analityka:nabor:n1:2026-12-24', obszar: 'analityka', pilnosc: 'dzis', tytul: 'Nabór po terminie: Koordynator · Gala', szczegol: 'wpisz wynik albo przedłuż', link: '/analytics/nabory' },
    ])
    expect(zbierzNaDzis(spokoj({ arkusz: { ...PELNY, nabory: [{ ...n, terminy: '2026-12-24, 2027-01-07' }] } }))).toEqual([])
  })

  it('IT: sprawy z GitHuba, brak odczytu zgłoszony, niepodłączone milczy', () => {
    const repo = { nazwa: 'crmp', url: 'u', strona: null, glowna: 'main', zmiana: TERAZ, testy: 'blad' as const, pr: [], galezie: [], uciete: false, naStart: [], zmiany: [], vercel: null, awarie: [] }
    expect(zbierzNaDzis(spokoj({ it: [repo] }))).toMatchObject([{ id: `it:testy:crmp:${TERAZ}`, obszar: 'it', pilnosc: 'pilne', link: '/it' }])
    expect(zbierzNaDzis(spokoj({ it: null }))[0].tytul).toContain('IT')
    expect(zbierzNaDzis(spokoj({ it: undefined }))).toEqual([])
  })

  it('sprawy skrzynki po terminie osobno, nadwyżka jednym wierszem', () => {
    const l = zbierzNaDzis(spokoj({
      skrzynka: { stan: 'polaczona', watchWygasa: TERAZ + 6 * DZIEN, ostatniaSynchronizacja: TERAZ, poTerminie: 4, sprawy: [{ id: 's1', temat: 'Dyplom', organizacja: 'uew.pl', oczekujeOd: TERAZ - 5 * DZIEN }] },
    }))
    expect(l).toEqual([
      { id: `skrzynka:s1:${TERAZ - 5 * DZIEN}`, obszar: 'skrzynka', pilnosc: 'pilne', tytul: 'Odpisz: Dyplom', szczegol: 'czeka 5 dni · uew.pl', link: '/skrzynka?sprawa=s1' },
      { id: 'skrzynka:reszta:3', obszar: 'skrzynka', pilnosc: 'wkrotce', tytul: '3 starsze sprawy po terminie', szczegol: 'odpisz albo oznacz jako załatwione', link: '/skrzynka' },
    ])
  })

  it('przypomnienia ze skrzynki: zwrot pilny, uczelnia i cisza na dziś, dopytanie jednym wierszem', () => {
    const x = { id: 't', temat: 'Senat', od: 1 }
    const l = zbierzNaDzis(spokoj({
      skrzynka: {
        stan: 'polaczona', watchWygasa: TERAZ + 6 * DZIEN, ostatniaSynchronizacja: TERAZ, poTerminie: 0, sprawy: [],
        sygnaly: { zwroty: [x], uczelnia: [x], przekazane: [{ ...x, osoba: 'Anna', dni: 6 }], dopytac: 3 },
      },
    }))
    expect(l.map((p) => [p.pilnosc, p.tytul])).toEqual([
      ['pilne', 'Mail nie doszedł: Senat'], ['dzis', 'Odpisz uczelni: Senat'], ['dzis', 'Zapytaj: Anna - Senat'], ['wkrotce', 'Bez odpowiedzi od tygodnia: 3 sprawy'],
    ])
  })

  it('kopia zapasowa: ostrzeżenie dopiero, gdy ostatnia jest starsza niż 8 dni i próba się nie udała', () => {
    const l = (kiedy: number | null, blad: string | null) => zbierzNaDzis(spokoj({ kopia: { kiedy, link: null, folder: null, blad } })).map((p) => p.tytul)
    expect(l(TERAZ - 7 * DZIEN, 'x')).toEqual([])
    expect(l(null, null)).toEqual([])
    expect(l(TERAZ - 9 * DZIEN, 'x')).toEqual(['Kopia zapasowa D.E.C.K. nie powstaje'])
    expect(l(null, 'x')).toHaveLength(1)
  })

  it('wyczerpany limit autozwrotek zgłasza się przez dobę', () => {
    const z = (limitZwrotek: number) => zbierzNaDzis(spokoj({
      skrzynka: { stan: 'polaczona', watchWygasa: TERAZ + 6 * DZIEN, ostatniaSynchronizacja: TERAZ, poTerminie: 0, sprawy: [], limitZwrotek },
    })).map((p) => p.tytul)
    expect(z(TERAZ - 3_600_000)).toEqual(['Skończył się dzienny limit autozwrotek'])
    expect(z(TERAZ - 2 * DZIEN)).toEqual([])
  })

  it('awarie systemu na górze: rozłączona skrzynka, wygasająca obserwacja, nieodczytane źródła', () => {
    const l = zbierzNaDzis(spokoj({
      skrzynka: { stan: 'rozlaczona', watchWygasa: null, ostatniaSynchronizacja: null, poTerminie: 0, sprawy: [] },
      dziennik: null,
      arkusz: { ...PELNY, projekty: [], zawiodly: ['Projekty'] },
    }))
    expect(l.map((p) => p.tytul)).toEqual(['Skrzynka kontakt@ jest rozłączona', 'Nie udało się odczytać: Projekty, Dziennik'])
    const w = zbierzNaDzis(spokoj({ skrzynka: { stan: 'polaczona', watchWygasa: TERAZ + 3_600_000, ostatniaSynchronizacja: TERAZ, poTerminie: 0, sprawy: [] } }))
    expect(w[0]).toMatchObject({ obszar: 'system', pilnosc: 'pilne', tytul: 'Nowa poczta przestaje docierać na bieżąco' })
  })

  it('niepołączona nigdy skrzynka nie jest awarią', () => {
    expect(zbierzNaDzis(spokoj({ skrzynka: { stan: 'brak', watchWygasa: null, ostatniaSynchronizacja: null, poTerminie: 0, sprawy: [] } }))).toEqual([])
  })

  it('Orbita: spóźniony etap pilny, na dziś - dziś, minione czekanie z adresatem, podpowiedź pominięta', () => {
    const l = zbierzNaDzis(spokoj({
      orbita: [
        zadanie(),
        zadanie({ id: 'z2', tytul: 'Regulamin', termin: '2026-12-30' }),
        zadanie({ id: 'z3', tytul: 'Workspace', termin: '2027-02-28', etapy: [etap({ nazwa: 'Konsultacje', rodzaj: 'czekanie', czekaNa: ['RUSS'], czekamDo: '2026-12-20' })] }),
      ],
    }))
    expect(l.map((p) => [p.pilnosc, p.tytul, p.szczegol])).toEqual([
      ['pilne', 'Zarządzenie: Koncepcja', 'spóźnione o 2 dni · termin 28.12'],
      ['dzis', 'Regulamin: Koncepcja', 'zacznij dziś · termin 30.12'],
      ['dzis', 'Workspace: Konsultacje', 'minął czas odpowiedzi: RUSS'],
    ])
    expect(zbierzNaDzis(spokoj({ orbita: [zadanie({ termin: '2027-06-01' })] }))).toEqual([])
  })

  it('Dziennik: bliski obowiązkowy termin pilny, trwające przygotowania - wkrótce, przyszłe pominięte', () => {
    const l = zbierzNaDzis(spokoj({
      dziennik: ksiega(
        cykl(),
        cykl({ id: 'w2', tytul: 'Budżet', miesiac: 1, dzien: 10, wyprzedzenieTygodni: 3 }),
        cykl({ id: 'w3', tytul: 'Później', miesiac: 1, dzien: 20, wyprzedzenieTygodni: 1 }),
      ),
    }))
    expect(l.map((p) => [p.id, p.pilnosc, p.szczegol])).toEqual([
      ['dziennik:w1:2026-12-27', 'pilne', 'termin 27.12, za 2 dni · rozlicza: KR'],
      ['dziennik:w2:2027-01-10', 'wkrotce', 'termin 10.01, za 16 dni · rozlicza: KR'],
    ])
  })

  it('obowiązek Dziennika, który jest już zadaniem Orbity, nie powtarza się', () => {
    const l = zbierzNaDzis(spokoj({
      dziennik: ksiega(cykl()),
      orbita: [zadanie({ termin: '2026-12-27', zrodlo: { typ: 'dziennik', wpisId: 'w1', termin: '2026-12-27' } })],
    }))
    expect(l.map((p) => p.obszar)).toEqual(['orbita'])
  })

  it('Planer: propozycje w swoim semestrze i twarde kolizje z najbliższych dwóch tygodni', () => {
    const w = (id: string, dzien: number, godzina: string | null): Wydarzenie =>
      ({ ...POLA_DOMYSLNE, id, tytul: id, kategoria: 'ZEBRANIA', rok: 2026, miesiac: 12, dzien, godzina, sala: null, osoby: ['Jula'] })
    const l = zbierzNaDzis(spokoj({
      planer: {
        wydarzenia: [w('a', 28, '18:00'), w('b', 28, '18:30'), w('c', 29, null), w('d', 29, '10:00'), w('e', 20, '18:00'), w('f', 20, '18:00')],
        sesja: { wlaczony: false, od: null, przez: null }, sklad: [], propozycje: 2, ok: true, semestrPropozycji: '2026L',
      },
    }))
    expect(l).toEqual([
      { id: 'planer:propozycje:2026L:2', obszar: 'planer', pilnosc: 'dzis', tytul: '2 propozycje zarządu do decyzji', link: '/planer?semestr=2026L' },
      { id: 'planer:kolizja:2026-12-28:Jula', obszar: 'planer', pilnosc: 'dzis', tytul: 'Kolizja 28.12: Jula', szczegol: 'godziny wydarzeń się nakładają', link: '/planer?semestr=2026Z&miesiac=2026-12' },
    ])
  })

  it('pilne przed dzisiejszymi, dzisiejsze przed wkrótce', () => {
    const l = zbierzNaDzis(spokoj({ arkusz: { ...PELNY, projekty: [] }, dziennik: ksiega(cykl()), orbita: [zadanie({ termin: '2026-12-30' })] }))
    expect(l.map((p) => p.pilnosc)).toEqual(['pilne', 'dzis', 'dzis'])
  })
})

describe('brakiAnalityki', () => {
  it('puste zakładki, brak ostatniej edycji i brak KPI bieżącego roku', () => {
    expect(brakiAnalityki({ ...PELNY, czlonkowie: [], projekty: [], rekrutacje: [rekrutacja('wiosna', 2026)], punkty: [kpi('2025/2026')] }, DZIS))
      .toEqual(['członkowie', 'projekty', "rekrutacja J'26", 'KPI 2026/2027'])
    expect(brakiAnalityki(PELNY, DZIS)).toEqual([])
  })

  it('nieodczytana zakładka to nie brak danych', () => {
    expect(brakiAnalityki({ ...PELNY, czlonkowie: [], zawiodly: ['Członkowie'] }, DZIS)).toEqual([])
  })

  it('w marcu oczekuje jesieni z poprzedniego roku, w czerwcu wiosny', () => {
    expect(brakiAnalityki(PELNY, { rok: 2027, miesiac: 3, dzien: 1 })).toEqual([])
    expect(brakiAnalityki(PELNY, { rok: 2027, miesiac: 6, dzien: 1 })).toEqual(["rekrutacja W'27"])
  })
})
