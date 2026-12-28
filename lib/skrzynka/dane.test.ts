import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Sprawa } from '@/lib/skrzynka/typy'
import { DOMYSLNA_KLASYFIKACJA, DOMYSLNA_ZWROTKA, DOMYSLNE_PRZELACZNIKI } from '@/lib/skrzynka/domyslne'

/** Firestore w pamięci - dokumenty, partie, transakcje i proste zapytania (where, orderBy, startAfter, limit, count). */
const { baza, admin } = vi.hoisted(() => {
  type Dane = Record<string, unknown>
  type Ref = { sciezka: string }
  const baza = new Map<string, Dane>()
  const snap = (s: string) => ({
    id: s.split('/').pop()!,
    ref: { sciezka: s },
    exists: baza.has(s),
    data: () => baza.get(s),
    // Pole może być ścieżką z kropką (`ostatnia.kiedy`) - jak w Firestore.
    get: (pole: string) => pole.split('.').reduce<unknown>((o, k) => (o as Dane | undefined)?.[k], baza.get(s)),
  })
  type Migawka = ReturnType<typeof snap>
  const zapisz = (s: string, d: Dane, scal?: boolean) => baza.set(s, scal ? { ...baza.get(s), ...d } : { ...d })
  const firestore = {
    getAll: async (...refs: Ref[]) => refs.map((r) => snap(r.sciezka)),
    batch: () => {
      const ops: (() => void)[] = []
      return {
        set: (r: Ref, d: Dane, o?: { merge?: boolean }) => ops.push(() => zapisz(r.sciezka, d, o?.merge)),
        update: (r: Ref, d: Dane) => ops.push(() => zapisz(r.sciezka, d, true)),
        delete: (r: Ref) => ops.push(() => baza.delete(r.sciezka)),
        commit: async () => ops.forEach((f) => f()),
      }
    },
    runTransaction: async <T,>(f: (t: unknown) => Promise<T>) =>
      f({
        get: async (r: Ref) => snap(r.sciezka),
        set: (r: Ref, d: Dane, o?: { merge?: boolean }) => zapisz(r.sciezka, d, o?.merge),
        update: (r: Ref, d: Dane) => zapisz(r.sciezka, d, true),
      }),
  }
  const dok = (sciezka: string) => ({
    sciezka,
    firestore,
    get: async () => snap(sciezka),
    set: async (d: Dane, o?: { merge?: boolean }) => zapisz(sciezka, d, o?.merge),
    delete: async () => {
      baza.delete(sciezka)
    },
  })
  const por = (a: unknown, b: unknown) => ((a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0)
  const spelnia = (v: unknown, op: string, w: unknown) => {
    if (v === undefined || v === null) return false
    const r = por(v, w)
    return op === '==' ? v === w : op === '<' ? r < 0 : op === '>' ? r > 0 : op === '>=' ? r >= 0 : op === '<=' ? r <= 0 : false
  }
  type Opis = { warunki: [string, string, unknown][]; kolejnosc: [string, string] | null; ile: number; po: unknown }
  interface Zapytanie {
    where(p: string, op: string, w: unknown): Zapytanie
    orderBy(p: string, kier?: string): Zapytanie
    limit(n: number): Zapytanie
    startAfter(w: unknown): Zapytanie
    get(): Promise<{ docs: Migawka[]; empty: boolean; size: number }>
    count(): { get(): Promise<{ data(): { count: number } }> }
  }
  const zapytanie = (nazwa: string, z: Opis): Zapytanie => {
    const wyniki = () => {
      let docs = [...baza.keys()]
        .filter((k) => k.startsWith(`${nazwa}/`))
        .map(snap)
        .filter((d) => z.warunki.every(([p, op, w]) => spelnia(d.get(p), op, w)))
      if (z.kolejnosc) {
        const [p, kier] = z.kolejnosc
        const zn = kier === 'desc' ? -1 : 1
        docs.sort((a, b) => por(a.get(p), b.get(p)) * zn)
        if (z.po !== undefined) docs = docs.filter((d) => por(d.get(p), z.po) * zn > 0)
      }
      return docs.slice(0, z.ile)
    }
    return {
      where: (p, op, w) => zapytanie(nazwa, { ...z, warunki: [...z.warunki, [p, op, w]] }),
      orderBy: (p, kier = 'asc') => zapytanie(nazwa, { ...z, kolejnosc: [p, kier] }),
      limit: (n) => zapytanie(nazwa, { ...z, ile: n }),
      startAfter: (w) => zapytanie(nazwa, { ...z, po: w }),
      get: async () => {
        const docs = wyniki()
        return { docs, empty: !docs.length, size: docs.length }
      },
      count: () => ({ get: async () => ({ data: () => ({ count: wyniki().length }) }) }),
    }
  }
  const kolekcja = (nazwa: string) => ({
    firestore,
    doc: (id: string) => dok(`${nazwa}/${id}`),
    ...zapytanie(nazwa, { warunki: [], kolejnosc: null, ile: Infinity, po: undefined }),
  })
  return {
    baza,
    admin: {
      skrzynkaStanRef: () => dok('skrzynka/stan'),
      skrzynkaUstawieniaRef: () => dok('skrzynka/ustawienia'),
      ustawieniaRef: (nazwa: string) => dok(`ustawienia/${nazwa}`),
      sprawyRef: () => kolekcja('skrzynkaSprawy'),
      kontaktyRef: () => kolekcja('skrzynkaKontakty'),
      organizacjeRef: () => kolekcja('skrzynkaOrganizacje'),
      dzialaniaRef: () => kolekcja('skrzynkaDzialania'),
      zwrotkiRef: () => kolekcja('skrzynkaZwrotki'),
      skrzynkaLicznikRef: (nazwa: string) => dok(`skrzynka/${nazwa}`),
    },
  }
})
vi.mock('@/lib/firebase/admin', () => admin)

import {
  DOMYSLNA_STOPKA, czytajSprawe, czytajSprawy, czytajStan, czytajUstawienia, dodajPomijanie, kartaKontaktu, kartaOrganizacji, kluczListy,
  RETENCJA_DZIALAN_MS, listaDzialan, wszystkieSprawy, wyczyscNieaktualne, usunStareDzialania, zapiszDzialania,
  liczniki, listaKontaktow, listaOrganizacji, listaSpraw, obrazSkrzynki, pomijane, rozlaczStan, skladZarzadu, usunDaneSkrzynki, uzupelnijKlucze,
  RETENCJA_SPRAW_MS, sprawyDoLiczb, usunStareSprawy, nadajNumery, usunStareZwrotki, zapiszGmail, zarezerwujZwrotke, wezDzierzawe, zapiszStan, zapiszUstawienia, zapiszWynik, zmienOrganizacje, zmienSprawe, zwolnijDzierzawe,
} from '@/lib/skrzynka/dane'

const sprawa = (id: string, n: Partial<Sprawa> = {}): Sprawa => ({
  id, temat: 'T', status: 'do-odpowiedzi', oczekujeOd: 100, nowa: true, kontakt: 'anna@firma.pl', organizacja: 'firma.pl',
  ostatnia: { kiedy: 100, kierunek: 'oni', fragment: 'f' }, wiadomosci: 1, przypisana: null, kategoriaGmail: null, zmieniono: 1,
  kategoria: 'nieokreslona', regula: null, kategoriaReczna: false, priorytet: null, przypisanaZrodlo: null, przekazanie: null,
  formularzBezAdresu: false, kategorieWGmailu: [], gmail: null, numer: null, poczatek: null, pierwszaOdpowiedz: null, ...n,
})

beforeEach(() => baza.clear())

describe('stan', () => {
  it('bez dokumentu null; zapis scala pola; import i liczby z wartościami domyślnymi', async () => {
    expect(await czytajStan()).toBeNull()
    await zapiszStan({ email: 'kontakt@x', token: 'enc', polaczona: true, historyId: '7' })
    await zapiszStan({ ostatniaSynchronizacja: 5 })
    expect(await czytajStan()).toEqual({
      email: 'kontakt@x', token: 'enc', historyId: '7', watchWygasa: null, ostatniaSynchronizacja: 5,
      dzierzawaDo: 0, doPowtorki: false, polaczona: true, kalendarz: false, dysk: false, zmiany: false, limitZwrotek: null, wersjaDanych: 1, przeliczenieOd: null, import: { trwa: false, zrobione: 0, razem: 0, strona: null },
    })
  })
})

describe('dzierżawa synchronizacji', () => {
  beforeEach(() => zapiszStan({ token: 'enc', polaczona: true }))

  it('druga synchronizacja w trakcie zgłasza powtórkę; pierwsza robi wtedy jeszcze rundę', async () => {
    expect(await wezDzierzawe(1_000)).toBe(true)
    expect(await wezDzierzawe(2_000)).toBe(false)
    expect(await zwolnijDzierzawe(3_000)).toBe(true)
    expect(baza.get('skrzynka/stan')).toMatchObject({ doPowtorki: false, dzierzawaDo: 63_000 })
    expect(await zwolnijDzierzawe(4_000)).toBe(false)
    expect(baza.get('skrzynka/stan')).toMatchObject({ dzierzawaDo: 0 })
  })

  it('przeterminowana dzierżawa nie blokuje', async () => {
    expect(await wezDzierzawe(1_000)).toBe(true)
    expect(await wezDzierzawe(1_000 + 61_000)).toBe(true)
  })
})

describe('ustawienia Skrzynki 4', () => {
  it('czytajUstawienia bez dokumentu daje bezpieczne przełączniki i domyślną klasyfikację', async () => {
    const u = await czytajUstawienia()
    expect(u.przelaczniki).toEqual(DOMYSLNE_PRZELACZNIKI)
    expect(u.przelaczniki.trybProbny).toBe(true)
    expect(u.zespol).toEqual([])
    expect(u.klasyfikacja).toEqual(DOMYSLNA_KLASYFIKACJA)
  })

  it('czytajUstawienia z uszkodzonymi polami daje wartości bezpieczne', async () => {
    baza.set('skrzynka/ustawienia', { przelaczniki: 'x', zespol: null, klasyfikacja: { progAdresatow: 'pięć', slowaOferty: [1, 'oferta'] } })
    const u = await czytajUstawienia()
    expect(u.przelaczniki).toEqual(DOMYSLNE_PRZELACZNIKI)
    expect(u.zespol).toEqual([])
    expect(u.klasyfikacja.progAdresatow).toBe(5)
    expect(u.klasyfikacja.slowaOferty).toEqual(['oferta'])
    expect(u.klasyfikacja.slowaPromocji).toEqual(DOMYSLNA_KLASYFIKACJA.slowaPromocji)
  })

  it('czytajUstawienia uzupełnia brakujący przełącznik domyślnym', async () => {
    baza.set('skrzynka/ustawienia', { przelaczniki: { trybProbny: false, asystent: 'tak' } })
    const u = await czytajUstawienia()
    expect(u.przelaczniki).toEqual({ ...DOMYSLNE_PRZELACZNIKI, trybProbny: false })
  })

  it('czytajUstawienia pomija osoby zespołu bez imienia albo adresów', async () => {
    baza.set('skrzynka/ustawienia', {
      zespol: [
        { imie: 'Anna', adresy: ['anna@samorzad.ue.wroc.pl'], obszary: ['Juwenalia'], kategorie: ['studenci', 'zla'] },
        { imie: '', adresy: ['x@samorzad.ue.wroc.pl'] },
        { imie: 'Bartek', adresy: [] },
      ],
    })
    expect((await czytajUstawienia()).zespol).toEqual([
      { imie: 'Anna', adresy: ['anna@samorzad.ue.wroc.pl'], obszary: ['Juwenalia'], kategorie: ['studenci'] },
    ])
  })

  it('stara sprawa bez nowych pól dostaje wartości domyślne; przypisanie sprzed zmian liczy się jako ręczne', async () => {
    baza.set('skrzynkaSprawy/t1', { temat: 'T', status: 'do-odpowiedzi', przypisana: 'Anna' })
    baza.set('skrzynkaSprawy/t2', { temat: 'T', status: 'do-odpowiedzi', kategoria: 'zla' })
    const m = await czytajSprawy(['t1', 't2'])
    expect(m.get('t1')).toMatchObject({
      kategoria: 'nieokreslona', regula: null, kategoriaReczna: false, priorytet: null, przypisanaZrodlo: 'reczne',
      przekazanie: null, formularzBezAdresu: false, kategorieWGmailu: [],
    })
    expect(m.get('t2')).toMatchObject({ kategoria: 'nieokreslona', przypisanaZrodlo: null })
  })

  it('nowe pola sprawy przechodzą przez zapis i odczyt', async () => {
    const s = sprawa('t3', {
      kategoria: 'studenci', regula: '6-studenci', priorytet: 'wysoki', przypisana: 'Anna', przypisanaZrodlo: 'auto',
      przekazanie: { osoba: 'Anna', od: 50 }, kategorieWGmailu: ['studenci'],
    })
    await zapiszWynik({ sprawy: [s], kontakty: [], organizacje: [] })
    expect((await czytajSprawy(['t3'])).get('t3')).toEqual(s)
  })
})

describe('zmiany ręczne - Skrzynka 4', () => {
  it('zmienSprawe z przypisaniem ustawia źródło reczne, także przy wyczyszczeniu', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1', { przypisana: 'Anna', przypisanaZrodlo: 'auto' })], kontakty: [], organizacje: [] })
    expect(await zmienSprawe('t1', { przypisana: 'Jula' })).toMatchObject({ przypisana: 'Jula', przypisanaZrodlo: 'reczne' })
    expect(await zmienSprawe('t1', { przypisana: null })).toMatchObject({ przypisana: null, przypisanaZrodlo: 'reczne' })
  })

  it('zmienSprawe ze statusem czyści przekazanie', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1', { status: 'w-toku', oczekujeOd: null, przekazanie: { osoba: 'Anna', od: 5 } })], kontakty: [], organizacje: [] })
    expect(await zmienSprawe('t1', { status: 'zalatwiona' })).toMatchObject({ status: 'zalatwiona', przekazanie: null })
  })

  it('zmienSprawe bez statusu zostawia przekazanie', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1', { status: 'w-toku', oczekujeOd: null, przekazanie: { osoba: 'Anna', od: 5 } })], kontakty: [], organizacje: [] })
    expect(await zmienSprawe('t1', { nowa: false })).toMatchObject({ przekazanie: { osoba: 'Anna', od: 5 } })
  })

  it('zmienSprawe z kategorią ustawia kategoriaReczna i regułę reczna', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1', { kategoria: 'nieokreslona', regula: '10-reszta' })], kontakty: [], organizacje: [] })
    expect(await zmienSprawe('t1', { kategoria: 'promocja' })).toMatchObject({ kategoria: 'promocja', kategoriaReczna: true, regula: 'reczna' })
  })

  it('wyczyscNieaktualne: przekazanie i przypisanie auto osoby spoza Zespołu znikają, ręczne zostaje', async () => {
    await zapiszWynik({
      sprawy: [
        sprawa('t1', { status: 'w-toku', oczekujeOd: null, przypisana: 'Anna', przypisanaZrodlo: 'auto', przekazanie: { osoba: 'Anna', od: 5 } }),
        sprawa('t2', { przypisana: 'Anna', przypisanaZrodlo: 'reczne', przekazanie: { osoba: 'Anna', od: 5 } }),
        sprawa('t3', { przypisana: 'Bartek', przypisanaZrodlo: 'auto', przekazanie: { osoba: 'Bartek', od: 5 } }),
      ],
      kontakty: [],
      organizacje: [],
    })
    expect(await wyczyscNieaktualne(['Bartek'])).toBe(2)
    const m = await czytajSprawy(['t1', 't2', 't3'])
    expect(m.get('t1')).toMatchObject({ przypisana: null, przypisanaZrodlo: null, przekazanie: null, status: 'w-toku' })
    expect(m.get('t2')).toMatchObject({ przypisana: 'Anna', przypisanaZrodlo: 'reczne', przekazanie: null })
    expect(m.get('t3')).toMatchObject({ przypisana: 'Bartek', przekazanie: { osoba: 'Bartek', od: 5 } })
  })

  it('wszystkieSprawy czyta całą kolekcję', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1'), sprawa('t2')], kontakty: [], organizacje: [] })
    expect((await wszystkieSprawy()).map((s) => s.id).sort()).toEqual(['t1', 't2'])
  })
})

describe('dziennik działań', () => {
  const wpis = (kiedy: number, wynik: 'wykonano' | 'probnie' | 'blad' = 'probnie') => ({
    kiedy, watek: `t${kiedy}`, rodzaj: 'etykieta' as const, szczegoly: 'dodaj „CRM/4 Studenci i formularz”', powod: 'reguła 6-studenci', wynik,
  })

  it('lista od najnowszych, stronami; filtr tylko próbnych', async () => {
    await zapiszDzialania([wpis(100), wpis(300, 'wykonano'), wpis(200)])
    const wszystkie = await listaDzialan({ tylkoProbne: false, po: null }, 2)
    expect(wszystkie.dzialania.map((d) => d.kiedy)).toEqual([300, 200])
    const dalej = await listaDzialan({ tylkoProbne: false, po: wszystkie.nastepna }, 2)
    expect(dalej.dzialania.map((d) => d.kiedy)).toEqual([100])
    expect(dalej.nastepna).toBeNull()
    const probne = await listaDzialan({ tylkoProbne: true, po: null })
    expect(probne.dzialania.map((d) => d.kiedy)).toEqual([200, 100])
    expect(probne.dzialania[0]).toMatchObject({ watek: 't200', rodzaj: 'etykieta', wynik: 'probnie', powod: 'reguła 6-studenci' })
  })

  it('usunStareDzialania usuwa wpisy starsze niż 90 dni i zostawia młodsze', async () => {
    const teraz = 200 * 86_400_000
    expect(RETENCJA_DZIALAN_MS).toBe(90 * 24 * 3_600_000)
    await zapiszDzialania([wpis(teraz - RETENCJA_DZIALAN_MS - 1), wpis(teraz - 1000)])
    expect(await usunStareDzialania(teraz)).toBe(1)
    expect((await listaDzialan({ tylkoProbne: false, po: null })).dzialania.map((d) => d.kiedy)).toEqual([teraz - 1000])
  })

  it('usunDaneSkrzynki usuwa też dziennik działań', async () => {
    await zapiszDzialania([wpis(100)])
    await usunDaneSkrzynki()
    expect([...baza.keys()].some((k) => k.startsWith('skrzynkaDzialania/'))).toBe(false)
  })
})

describe('sprawy, kontakty, organizacje', () => {
  it('zapis i odczyt sprawy po id wątku; brak - nie ma w mapie', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1')], kontakty: [], organizacje: [] })
    const m = await czytajSprawy(['t1', 't2'])
    expect(m.get('t1')).toEqual(sprawa('t1'))
    expect(m.has('t2')).toBe(false)
    expect((await czytajSprawy([])).size).toBe(0)
  })

  it('nie nadpisuje nazwy i typu organizacji ani znanego imienia kontaktu', async () => {
    baza.set('skrzynkaOrganizacje/firma.pl', { domena: 'firma.pl', nazwa: 'Firma S.A.', typ: 'sponsor' })
    baza.set('skrzynkaKontakty/anna@firma.pl', { email: 'anna@firma.pl', imie: 'Anna Kowalska', organizacja: 'firma.pl', typ: null })
    await zapiszWynik({
      sprawy: [],
      kontakty: [{ email: 'anna@firma.pl', imie: '', organizacja: 'firma.pl', typ: null }, { email: 'jan@nowa.pl', imie: 'Jan', organizacja: 'nowa.pl', typ: null }],
      organizacje: [{ domena: 'firma.pl', nazwa: 'firma.pl', typ: 'inne' }, { domena: 'nowa.pl', nazwa: 'nowa.pl', typ: 'inne' }, { domena: 'nowa.pl', nazwa: 'nowa.pl', typ: 'inne' }],
    })
    expect(baza.get('skrzynkaOrganizacje/firma.pl')).toEqual({ domena: 'firma.pl', nazwa: 'Firma S.A.', typ: 'sponsor' })
    expect(baza.get('skrzynkaOrganizacje/nowa.pl')).toEqual({ domena: 'nowa.pl', nazwa: 'nowa.pl', typ: 'inne' })
    expect(baza.get('skrzynkaKontakty/anna@firma.pl')).toMatchObject({ imie: 'Anna Kowalska' })
    expect(baza.get('skrzynkaKontakty/jan@nowa.pl')).toMatchObject({ imie: 'Jan' })
  })

  it('pomijane adresy i domeny małymi literami; bez dokumentu puste', async () => {
    expect(await pomijane()).toEqual({ adresy: [], domeny: [] })
    baza.set('skrzynka/ustawienia', { pomijaneAdresy: ['News@Sklep.pl', 5], pomijaneDomeny: ['Reklama.pl'] })
    expect(await pomijane()).toEqual({ adresy: ['news@sklep.pl'], domeny: ['reklama.pl'] })
  })
})

describe('liczniki', () => {
  it('bez połączenia - stan brak', async () => {
    expect((await liczniki(0)).stan).toBe('brak')
  })

  it('liczy statusy i sprawy po terminie; rozłączona zachowuje liczby', async () => {
    const wtorek = Date.UTC(2026, 9, 20, 8)
    await zapiszStan({ token: 'enc', polaczona: false, ostatniaSynchronizacja: 9 })
    await zapiszWynik({
      sprawy: [
        sprawa('a', { oczekujeOd: Date.UTC(2026, 9, 14, 13) }),
        sprawa('b', { oczekujeOd: Date.UTC(2026, 9, 16, 7) }),
        sprawa('c', { status: 'do-przejrzenia', oczekujeOd: null }),
        sprawa('d', { status: 'czeka-na-nich', oczekujeOd: null }),
        sprawa('e', { status: 'w-toku', oczekujeOd: null }),
      ],
      kontakty: [],
      organizacje: [],
    })
    expect(await liczniki(wtorek)).toEqual({
      stan: 'rozlaczona', doOdpowiedzi: 2, poTerminie: 1, doPrzejrzenia: 1, czekaNaNich: 1, wToku: 1, zalatwione: 0, pominiete: 0, ostatniaSynchronizacja: 9,
    })
  })
})

describe('lista spraw', () => {
  const kiedy = (k: number) => ({ ostatnia: { kiedy: k, kierunek: 'oni' as const, fragment: '' } })

  it('klucz: status, czas z zerami do 15 cyfr, id', () => {
    expect(kluczListy({ id: 't1', status: 'zalatwiona', ...kiedy(1792000000000) })).toBe('zalatwiona|001792000000000|t1')
  })

  it('jeden status od najnowszej; strony; inne statusy poza listą', async () => {
    await zapiszWynik({
      sprawy: [
        sprawa('a', { status: 'zalatwiona', oczekujeOd: null, ...kiedy(100) }),
        sprawa('b', { status: 'zalatwiona', oczekujeOd: null, ...kiedy(300) }),
        sprawa('c', { status: 'zalatwiona', oczekujeOd: null, ...kiedy(200) }),
        sprawa('d', { status: 'pominieta', oczekujeOd: null, ...kiedy(400) }),
      ],
      kontakty: [],
      organizacje: [],
    })
    const s1 = await listaSpraw('zalatwiona', null, 2)
    expect(s1.sprawy.map((s) => s.id)).toEqual(['b', 'c'])
    expect(s1.nastepna).toBe('zalatwiona|000000000000200|c')
    const s2 = await listaSpraw('zalatwiona', s1.nastepna, 2)
    expect(s2.sprawy.map((s) => s.id)).toEqual(['a'])
    expect(s2.nastepna).toBeNull()
  })

  it('Do odpowiedzi: najdłużej czekające na górze', async () => {
    await zapiszWynik({
      sprawy: [sprawa('x', { oczekujeOd: 500 }), sprawa('y', { oczekujeOd: 100 }), sprawa('z', { status: 'w-toku', oczekujeOd: null })],
      kontakty: [],
      organizacje: [],
    })
    expect((await listaSpraw('do-odpowiedzi', null)).sprawy.map((s) => s.id)).toEqual(['y', 'x'])
  })

  it('sprawy sprzed wersji 2 dostają klucz raz', async () => {
    await zapiszStan({ token: 'enc', polaczona: true })
    baza.set('skrzynkaSprawy/stara', { temat: 'T', status: 'zalatwiona', oczekujeOd: null, ostatnia: { kiedy: 100, kierunek: 'oni', fragment: '' } })
    expect((await listaSpraw('zalatwiona', null)).sprawy).toEqual([])
    expect(await uzupelnijKlucze()).toBe(1)
    expect((await listaSpraw('zalatwiona', null)).sprawy.map((s) => s.id)).toEqual(['stara'])
    expect((await czytajStan())?.wersjaDanych).toBe(2)
    expect(await uzupelnijKlucze()).toBe(0)
  })
})

describe('zmiany ręczne', () => {
  it('status: niezmiennik czekania, ręczne Do odpowiedzi liczy od teraz, klucz i zmieniono', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1')], kontakty: [], organizacje: [] })
    const a = await zmienSprawe('t1', { status: 'w-toku' }, 5_000)
    expect(a).toMatchObject({ status: 'w-toku', oczekujeOd: null, zmieniono: 5_000 })
    expect(baza.get('skrzynkaSprawy/t1')).toMatchObject({ klucz: 'w-toku|000000000000100|t1', zmieniono: 5_000 })
    expect((await listaSpraw('w-toku', null)).sprawy.map((s) => s.id)).toEqual(['t1'])
    const b = await zmienSprawe('t1', { status: 'do-odpowiedzi' }, 9_000)
    expect(b).toMatchObject({ status: 'do-odpowiedzi', oczekujeOd: 9_000 })
  })

  it('przypisanie i znacznik nowej wiadomości bez zmiany statusu; brak sprawy - null', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1')], kontakty: [], organizacje: [] })
    expect(await zmienSprawe('t1', { przypisana: 'Jula', nowa: false }, 1)).toMatchObject({ status: 'do-odpowiedzi', oczekujeOd: 100, przypisana: 'Jula', nowa: false })
    expect(await zmienSprawe('t1', { przypisana: null }, 2)).toMatchObject({ przypisana: null })
    expect(await zmienSprawe('brak', { status: 'w-toku' })).toBeNull()
    expect(await czytajSprawe('t1')).toMatchObject({ id: 't1', przypisana: null })
    expect(await czytajSprawe('brak')).toBeNull()
  })

  it('pomijanie: małymi literami i bez powtórzeń', async () => {
    await dodajPomijanie('adres', 'News@Sklep.pl')
    await dodajPomijanie('adres', 'news@sklep.pl')
    await dodajPomijanie('domena', 'Reklama.pl')
    expect(await pomijane()).toEqual({ adresy: ['news@sklep.pl'], domeny: ['reklama.pl'] })
  })

  it('Skład zarządu z ustawień Planera', async () => {
    expect(await skladZarzadu()).toEqual([])
    baza.set('ustawienia/sklad', { osoby: ['Jula', 'Kuba'] })
    expect(await skladZarzadu()).toEqual(['Jula', 'Kuba'])
  })

  it('kontakty w partii bez powtórzeń - wygrywa wersja z imieniem', async () => {
    await zapiszWynik({
      sprawy: [],
      kontakty: [
        { email: 'anna@firma.pl', imie: 'Anna', organizacja: 'firma.pl', typ: null },
        { email: 'anna@firma.pl', imie: '', organizacja: 'firma.pl', typ: null },
      ],
      organizacje: [],
    })
    expect(baza.get('skrzynkaKontakty/anna@firma.pl')).toMatchObject({ imie: 'Anna' })
  })
})

describe('ustawienia', () => {
  it('bez dokumentu - domyślna stopka i puste listy; zapis scala z resztą', async () => {
    const reszta = { przelaczniki: DOMYSLNE_PRZELACZNIKI, zespol: [], klasyfikacja: DOMYSLNA_KLASYFIKACJA, zwrotka: DOMYSLNA_ZWROTKA }
    expect(await czytajUstawienia()).toEqual({ stopka: DOMYSLNA_STOPKA, stopkaHtml: '', pomijaneAdresy: [], pomijaneDomeny: [], ...reszta })
    await dodajPomijanie('adres', 'a@x.pl')
    expect(await zapiszUstawienia({ stopka: 'Pozdrawiamy' })).toEqual({ stopka: 'Pozdrawiamy', stopkaHtml: '', pomijaneAdresy: ['a@x.pl'], pomijaneDomeny: [], ...reszta })
    expect(await zapiszUstawienia({ pomijaneAdresy: [] })).toEqual({ stopka: 'Pozdrawiamy', stopkaHtml: '', pomijaneAdresy: [], pomijaneDomeny: [], ...reszta })
    expect((await zapiszUstawienia({ stopkaHtml: '<p>S</p>' })).stopkaHtml).toBe('<p>S</p>')
  })
})

describe('kontakty i organizacje', () => {
  const kiedy = (k: number) => ({ ostatnia: { kiedy: k, kierunek: 'oni' as const, fragment: '' } })
  const wypelnij = () =>
    zapiszWynik({
      sprawy: [
        sprawa('t1', { kontakt: 'anna@firma.pl', ...kiedy(100) }),
        sprawa('t2', { kontakt: 'anna@firma.pl', ...kiedy(300) }),
        sprawa('t3', { kontakt: 'jan@firma.pl', ...kiedy(200) }),
        sprawa('t4', { kontakt: 'ola@gmail.com', organizacja: null, ...kiedy(400) }),
      ],
      kontakty: [
        { email: 'jan@firma.pl', imie: 'Jan', organizacja: 'firma.pl', typ: null },
        { email: 'anna@firma.pl', imie: 'Anna', organizacja: 'firma.pl', typ: null },
        { email: 'ola@gmail.com', imie: '', organizacja: null, typ: null },
      ],
      organizacje: [
        { domena: 'ue.wroc.pl', nazwa: 'Uniwersytet Ekonomiczny', typ: 'uczelnia' },
        { domena: 'firma.pl', nazwa: 'firma.pl', typ: 'inne' },
      ],
    })

  it('kontakty alfabetycznie po adresie, stronami', async () => {
    await wypelnij()
    const s1 = await listaKontaktow(null, 2)
    expect(s1.kontakty.map((k) => k.email)).toEqual(['anna@firma.pl', 'jan@firma.pl'])
    expect(s1.nastepna).toBe('jan@firma.pl')
    expect(await listaKontaktow(s1.nastepna, 2)).toEqual({ kontakty: [{ email: 'ola@gmail.com', imie: '', organizacja: null, typ: null }], nastepna: null })
  })

  it('karta osoby: sprawy od najnowszej; nieznana osoba - null', async () => {
    await wypelnij()
    const k = await kartaKontaktu('anna@firma.pl')
    expect(k?.kontakt).toEqual({ email: 'anna@firma.pl', imie: 'Anna', organizacja: 'firma.pl', typ: null })
    expect(k?.sprawy.map((s) => s.id)).toEqual(['t2', 't1'])
    expect(await kartaKontaktu('brak@x.pl')).toBeNull()
  })

  it('organizacje po polsku alfabetycznie; karta z osobami i sprawami; zmiana nazwy i typu', async () => {
    await wypelnij()
    expect((await listaOrganizacji()).map((o) => o.nazwa)).toEqual(['firma.pl', 'Uniwersytet Ekonomiczny'])
    const k = await kartaOrganizacji('firma.pl')
    expect(k?.kontakty.map((x) => x.email)).toEqual(['anna@firma.pl', 'jan@firma.pl'])
    expect(k?.sprawy.map((s) => s.id)).toEqual(['t2', 't3', 't1'])
    expect(await kartaOrganizacji('brak.pl')).toBeNull()
    expect(await zmienOrganizacje('firma.pl', { nazwa: 'Firma S.A.', typ: 'sponsor' })).toEqual({ domena: 'firma.pl', nazwa: 'Firma S.A.', typ: 'sponsor' })
    expect(baza.get('skrzynkaOrganizacje/firma.pl')).toEqual({ domena: 'firma.pl', nazwa: 'Firma S.A.', typ: 'sponsor' })
    expect(await zmienOrganizacje('brak.pl', { typ: 'media' })).toBeNull()
  })
})

describe('rozłączenie', () => {
  const polacz = async () => {
    await zapiszStan({ email: 'kontakt@x', token: 'enc', polaczona: true, historyId: '7' })
    await zapiszWynik({
      sprawy: [sprawa('t1'), sprawa('t2')],
      kontakty: [{ email: 'anna@firma.pl', imie: 'Anna', organizacja: 'firma.pl', typ: null }],
      organizacje: [{ domena: 'firma.pl', nazwa: 'firma.pl', typ: 'inne' }],
    })
    baza.set('skrzynka/ustawienia', { stopka: 'S' })
  }

  it('bez usuwania: stan bez tokenu (panel pokaże „Połącz skrzynkę”), dane zostają', async () => {
    await polacz()
    await rozlaczStan()
    expect(await czytajStan()).toBeNull()
    expect(baza.get('skrzynka/stan')).toEqual({ polaczona: false, wersjaDanych: 5 })
    expect(baza.has('skrzynkaSprawy/t1')).toBe(true)
    expect((await liczniki(0)).stan).toBe('brak')
  })

  it('z usuwaniem: sprawy, kontakty, organizacje i stan znikają; ustawienia zostają', async () => {
    await polacz()
    expect(await usunDaneSkrzynki()).toBe(4)
    expect([...baza.keys()]).toEqual(['skrzynka/ustawienia'])
  })
})

describe('obraz skrzynki dla asystenta', () => {
  const TERAZ = Date.UTC(2026, 9, 20, 8)
  const DZIEN = 86_400_000
  const L = { stan: 'polaczona' as const, doOdpowiedzi: 3, poTerminie: 2, doPrzejrzenia: 1, czekaNaNich: 0, wToku: 4, zalatwione: 9, pominiete: 1, ostatniaSynchronizacja: 1 }
  const kiedy = (k: number) => ({ ostatnia: { kiedy: k, kierunek: 'oni' as const, fragment: 'TAJNA TREŚĆ' } })

  it('niepołączona albo bez liczników - null', async () => {
    expect(await obrazSkrzynki(TERAZ, null)).toBeNull()
    expect(await obrazSkrzynki(TERAZ, { ...L, stan: 'rozlaczona' })).toBeNull()
  })

  it('liczby, po terminie od najdłużej czekającej, organizacje z ruchem w 7 dni bez reklam - bez fragmentów i adresów', async () => {
    await zapiszWynik({
      sprawy: [
        sprawa('a', { temat: 'Sponsoring', organizacja: 'firma.pl', oczekujeOd: TERAZ - 10 * DZIEN, ...kiedy(TERAZ - 10 * DZIEN) }),
        sprawa('b', { temat: 'Sala', organizacja: null, kontakt: 'ola@gmail.com', oczekujeOd: TERAZ - 6 * DZIEN, ...kiedy(TERAZ - 6 * DZIEN) }),
        sprawa('c', { temat: 'Świeża', oczekujeOd: TERAZ - DZIEN, ...kiedy(TERAZ - DZIEN) }),
        sprawa('d', { status: 'w-toku', oczekujeOd: null, organizacja: 'ue.wroc.pl', ...kiedy(TERAZ - 2 * DZIEN) }),
        sprawa('e', { status: 'zalatwiona', oczekujeOd: null, organizacja: 'ue.wroc.pl', ...kiedy(TERAZ - 3 * DZIEN) }),
        sprawa('f', { status: 'zalatwiona', oczekujeOd: null, organizacja: 'stara.pl', ...kiedy(TERAZ - 30 * DZIEN) }),
        // Reklamy i newslettery - bez nich `reklama.pl` byłaby pierwsza (2 sprawy, alfabetycznie przed ue.wroc.pl).
        sprawa('g', { status: 'pominieta', oczekujeOd: null, organizacja: 'reklama.pl', ...kiedy(TERAZ - DZIEN) }),
        sprawa('h', { status: 'do-przejrzenia', oczekujeOd: null, organizacja: 'reklama.pl', ...kiedy(TERAZ - DZIEN) }),
      ],
      kontakty: [],
      organizacje: [{ domena: 'ue.wroc.pl', nazwa: 'Uniwersytet Ekonomiczny', typ: 'uczelnia' }],
    })
    const o = await obrazSkrzynki(TERAZ, L)
    expect(o).toEqual({
      liczby: { doOdpowiedzi: 3, poTerminie: 2, doPrzejrzenia: 1, czekaNaNich: 0, wToku: 4 },
      poTerminie: [
        { temat: 'Sponsoring', organizacja: 'firma.pl', dniCzekania: 10 },
        { temat: 'Sala', organizacja: null, dniCzekania: 6 },
      ],
      aktywneOrganizacje: [
        { nazwa: 'Uniwersytet Ekonomiczny', domena: 'ue.wroc.pl', sprawy: 2 },
        { nazwa: 'firma.pl', domena: 'firma.pl', sprawy: 1 },
      ],
    })
    expect(JSON.stringify(o)).not.toMatch(/TAJNA|@/)
  })

  it('w ciągu jednego dnia obraz się nie zmienia - sam upływ godzin nie unieważnia odprawy', async () => {
    const GODZINA = 3_600_000
    await zapiszWynik({
      sprawy: [
        // Czeka od 14.10, 15:00 - liczone w milisekundach byłoby 5 dni rano i 6 wieczorem.
        sprawa('a', { temat: 'Sala', oczekujeOd: TERAZ - 6 * DZIEN + 5 * GODZINA, ...kiedy(TERAZ - 6 * DZIEN + 5 * GODZINA) }),
        // Ruch 13.10, 15:00 - okno liczone od chwili wypadłoby wieczorem z 7 dni.
        sprawa('b', { status: 'w-toku', oczekujeOd: null, organizacja: 'ue.wroc.pl', ...kiedy(TERAZ - 7 * DZIEN + 5 * GODZINA) }),
      ],
      kontakty: [],
      organizacje: [],
    })
    const rano = await obrazSkrzynki(TERAZ, L)
    expect(rano?.poTerminie).toEqual([{ temat: 'Sala', organizacja: 'firma.pl', dniCzekania: 6 }])
    expect(rano?.aktywneOrganizacje.map((x) => x.domena)).toContain('ue.wroc.pl')
    expect(await obrazSkrzynki(TERAZ + 10 * GODZINA, L)).toEqual(rano)
  })
})

describe('zapis w Gmailu i zwrotki', () => {
  const T = Date.UTC(2026, 11, 26, 10)
  const DOBA = 86_400_000

  it('zapiszGmail nie rusza statusu zmienionego w międzyczasie', async () => {
    await zapiszWynik({ sprawy: [sprawa('t1')], kontakty: [], organizacje: [] })
    await zmienSprawe('t1', { status: 'zalatwiona' }, 5)
    const gmail = { status: 'do-odpowiedzi' as const, stany: ['do-odpowiedzi' as const], kategorie: ['studenci' as const] }
    await zapiszGmail([{ id: 't1', gmail }])
    expect(await czytajSprawe('t1')).toMatchObject({ status: 'zalatwiona', gmail })
  })

  it('numery rosną w obrębie roku', async () => {
    expect(await nadajNumery(2026, 3)).toBe(1)
    expect(await nadajNumery(2026, 1)).toBe(4)
    expect(await nadajNumery(2027, 1)).toBe(1)
  })

  it('jedna zwrotka na adres przez 7 dni, limit dzienny zeruje się następnego dnia', async () => {
    expect(await zarezerwujZwrotke('Ola@x.pl', T, 2)).toBe('ok')
    expect(await zarezerwujZwrotke('ola@x.pl', T + 6 * DOBA, 2)).toBe('niedawno')
    expect(await zarezerwujZwrotke('b@x.pl', T, 2)).toBe('ok')
    expect(await zarezerwujZwrotke('c@x.pl', T, 2)).toBe('limit')
    expect(await zarezerwujZwrotke('c@x.pl', T + DOBA, 2)).toBe('ok')
    await usunStareZwrotki(T + 7 * DOBA + 1)
    expect([...baza.keys()].filter((k) => k.startsWith('skrzynkaZwrotki/'))).toEqual(['skrzynkaZwrotki/c@x.pl'])
    expect(await zarezerwujZwrotke('ola@x.pl', T + 8 * DOBA, 2)).toBe('ok')
  })
})

describe('statystyki i retencja', () => {
  const T = Date.UTC(2026, 11, 28)
  const z = (id: string, kiedy: number, n: object = {}) => sprawa(id, { ostatnia: { kiedy, kierunek: 'oni', fragment: '' }, ...n })

  it('sprawyDoLiczb: tylko zgłoszenia z okresu i tylko pola do liczb', async () => {
    await zapiszWynik({ sprawy: [z('a', T, { poczatek: T - 5 }), z('b', T, { poczatek: T - 50 }), z('c', T, { poczatek: null })], kontakty: [], organizacje: [] })
    const w = await sprawyDoLiczb(T - 10)
    expect(w).toHaveLength(1)
    expect(Object.keys(w[0]).sort()).toEqual(['kategoria', 'oczekujeOd', 'pierwszaOdpowiedz', 'poczatek', 'przypisana', 'status'])
  })

  it('po 24 miesiącach sprawa znika, a osoba tylko wtedy, gdy nie ma innej', async () => {
    const stara = T - RETENCJA_SPRAW_MS - 1
    const osoba = (email: string) => ({ email, imie: '', organizacja: null, typ: null })
    await zapiszWynik({
      sprawy: [z('stara', stara, { kontakt: 'a@x.pl' }), z('stara2', stara, { kontakt: 'b@x.pl' }), z('nowa', T, { kontakt: 'b@x.pl' })],
      kontakty: [osoba('a@x.pl'), osoba('b@x.pl')], organizacje: [],
    })
    expect(await usunStareSprawy(T)).toBe(2)
    expect([...baza.keys()].filter((k) => /^(sprawy|kontakty|skrzynkaSprawy|skrzynkaKontakty)/.test(k)).map((k) => k.split('/')[1]).sort()).toEqual(['b@x.pl', 'nowa'])
  })
})
