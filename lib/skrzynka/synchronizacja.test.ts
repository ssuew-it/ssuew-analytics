import { DOMYSLNA_KLASYFIKACJA, DOMYSLNA_ZWROTKA, DOMYSLNE_PRZELACZNIKI, PUSTE_POLA_SPRAWY } from '@/lib/skrzynka/domyslne'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { WatekApi } from '@/lib/skrzynka/naglowki'
import type { Sprawa, UstawieniaSkrzynki } from '@/lib/skrzynka/typy'

// vi.mock jest wynoszony nad importy - zaślepki muszą powstać w vi.hoisted, inaczej fabryka trafi na niezainicjowane stałe.
const { dane, g, wymienKod, utworzonyZ, odwolajToken } = vi.hoisted(() => ({
  dane: {
    czytajStan: vi.fn(), zapiszStan: vi.fn(), wezDzierzawe: vi.fn(), zwolnijDzierzawe: vi.fn(),
    czytajSprawy: vi.fn(), zapiszWynik: vi.fn(), pomijane: vi.fn(),
    czytajSprawe: vi.fn(), czytajUstawienia: vi.fn(), rozlaczStan: vi.fn(), usunDaneSkrzynki: vi.fn(), listaSpraw: vi.fn(),
    zapiszDzialania: vi.fn(), wszystkieSprawy: vi.fn(), zapiszGmail: vi.fn(), nadajNumery: vi.fn(), zarezerwujZwrotke: vi.fn(),
  },
  g: {
    profil: vi.fn(), watek: vi.fn(), listaWatkow: vi.fn(), historia: vi.fn(), obserwuj: vi.fn(),
    watekDoOdpowiedzi: vi.fn(), wyslij: vi.fn(), zatrzymaj: vi.fn(), etykiety: vi.fn(),
    zmienEtykiety: vi.fn(), zalozEtykiete: vi.fn(), utworzSzkic: vi.fn(), watekPelny: vi.fn(),
  },
  wymienKod: vi.fn(),
  utworzonyZ: vi.fn(),
  odwolajToken: vi.fn(),
}))

vi.mock('@/lib/skrzynka/dane', () => dane)
vi.mock('@/lib/skrzynka/szyfr', () => ({ zaszyfruj: (t: string) => `enc:${t}`, odszyfruj: (t: string) => t.replace(/^enc:/, '') }))
vi.mock('@/lib/skrzynka/google', async (oryginal) => ({
  ...(await oryginal<typeof import('@/lib/skrzynka/google')>()),
  gmail: (...a: unknown[]) => {
    utworzonyZ(...a)
    return g
  },
  wymienKod: (...a: unknown[]) => wymienKod(...a),
  odwolajToken: (...a: unknown[]) => odwolajToken(...a),
}))

import {
  czytajWatekDlaModelu, dogonEtykiety, dopilnujSkrzynki, importujStrone, pokazWGmailu, polaczZmiany, raportUzgodnienia, uzgodnij, watkiDoUzgodnienia, klientGmaila, odnowObserwacje, polaczSkrzynke, przeliczZgloszenia, przetworzWatki, rozlaczSkrzynke, synchronizuj, wyslijMailSystemowy, wyslijOdpowiedz,
} from '@/lib/skrzynka/synchronizacja'
import { BladSkrzynki } from '@/lib/skrzynka/google'

const NASZ = 'kontakt@samorzad.ue.wroc.pl'
const TERAZ = Date.UTC(2026, 9, 14, 10)

function watek(id: string, wiadomosci: [od: string, kiedy: number, doKogo?: string][]): WatekApi {
  return {
    id,
    messages: wiadomosci.map(([od, kiedy, doKogo], i) => ({
      id: `${id}-${i}`,
      internalDate: String(kiedy),
      labelIds: ['INBOX'],
      snippet: 'treść',
      payload: { headers: [{ name: 'From', value: od }, { name: 'To', value: doKogo ?? NASZ }, { name: 'Subject', value: 'Sponsoring' }] },
    })),
  }
}

const USTAWIENIA: UstawieniaSkrzynki = {
  stopka: '-- \nSSUEW', stopkaHtml: '', pomijaneAdresy: [], pomijaneDomeny: [],
  przelaczniki: DOMYSLNE_PRZELACZNIKI, zespol: [], klasyfikacja: DOMYSLNA_KLASYFIKACJA, zwrotka: DOMYSLNA_ZWROTKA,
}
const wylaczona = { ...USTAWIENIA, przelaczniki: { ...DOMYSLNE_PRZELACZNIKI, synchronizacja: false } }

const stan = (n: object = {}) => ({
  email: NASZ, token: 'enc:refresh', historyId: '100', watchWygasa: null, ostatniaSynchronizacja: null,
  dzierzawaDo: 0, doPowtorki: false, polaczona: true, import: { trwa: false, zrobione: 0, razem: 0, strona: null }, ...n,
})

beforeEach(() => {
  vi.stubEnv('DECK_OWNER_EMAIL', NASZ)
  vi.stubEnv('SKRZYNKA_TEMAT', 'projects/deck-samorzad/topics/skrzynka')
  Object.values(dane).forEach((f) => f.mockReset())
  Object.values(g).forEach((f) => f.mockReset())
  wymienKod.mockReset()
  utworzonyZ.mockReset()
  odwolajToken.mockReset()
  dane.czytajSprawy.mockResolvedValue(new Map())
  dane.pomijane.mockResolvedValue({ adresy: [], domeny: [] })
  dane.czytajStan.mockResolvedValue(stan())
  dane.wezDzierzawe.mockResolvedValue(true)
  dane.zwolnijDzierzawe.mockResolvedValue(false)
  dane.czytajUstawienia.mockResolvedValue(USTAWIENIA)
  dane.nadajNumery.mockResolvedValue(7)
  dane.zarezerwujZwrotke.mockResolvedValue('ok')
  g.etykiety.mockResolvedValue({ labels: [{ id: 'Label_5', name: 'CRM/4 Studenci i formularz' }] })
})
afterEach(() => vi.unstubAllEnvs())

const zapisane = () => dane.zapiszWynik.mock.calls.at(-1)![0] as { sprawy: Sprawa[]; kontakty: unknown[]; organizacje: unknown[] }

describe('przetworzWatki', () => {
  it('nowa sprawa z kontaktem i organizacją; 404 pominięte; wątek do siebie bez kontaktu', async () => {
    g.watek.mockImplementation(async (id: string) => {
      if (id === 'usuniety') throw new BladSkrzynki('brak-watku', '404')
      if (id === 'siebie') return watek(id, [[NASZ, 50, NASZ]])
      return watek(id, [['Anna <anna@firma.pl>', 100]])
    })
    expect(await przetworzWatki(g as never, ['t1', 'usuniety', 'siebie', 't1'], { teraz: TERAZ, import: false })).toBe(2)
    expect(g.watek).toHaveBeenCalledTimes(3)
    const w = zapisane()
    expect(w.sprawy[0]).toMatchObject({
      id: 't1', temat: 'Sponsoring', status: 'do-odpowiedzi', oczekujeOd: 100, nowa: true, kontakt: 'anna@firma.pl', organizacja: 'firma.pl',
      ostatnia: { kiedy: 100, kierunek: 'oni', fragment: 'treść' }, wiadomosci: 1, przypisana: null, zmieniono: TERAZ,
    })
    expect(w.sprawy[1]).toMatchObject({ id: 'siebie', kontakt: null, organizacja: null, status: 'czeka-na-nich' })
    expect(w.kontakty).toEqual([{ email: 'anna@firma.pl', imie: 'Anna', organizacja: 'firma.pl', typ: null }])
    expect(w.organizacje).toEqual([{ domena: 'firma.pl', nazwa: 'firma.pl', typ: 'inne' }])
  })

  it('zachowuje przypisanie i przechodzi statusem przez automat', async () => {
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', {
      id: 't1', temat: 'Sponsoring', status: 'czeka-na-nich', oczekujeOd: null, nowa: false, kontakt: 'anna@firma.pl', organizacja: 'firma.pl',
      ostatnia: { kiedy: 100, kierunek: 'my', fragment: '' }, wiadomosci: 1, przypisana: 'Jula', kategoriaGmail: null, zmieniono: 1,
    }]]))
    g.watek.mockResolvedValue(watek('t1', [[NASZ, 100, 'anna@firma.pl'], ['anna@firma.pl', 200]]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'do-odpowiedzi', oczekujeOd: 200, przypisana: 'Jula' })
  })

  it('pomijany adres albo domena - Pominięta', async () => {
    dane.pomijane.mockResolvedValue({ adresy: [], domeny: ['sklep.pl'] })
    g.watek.mockResolvedValue(watek('t1', [['news@sklep.pl', 100]]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0].status).toBe('pominieta')
  })

  const zapisana = (n: Partial<Sprawa>): Sprawa => ({ ...PUSTE_POLA_SPRAWY,
    id: 't1', temat: 'Sponsoring', status: 'do-odpowiedzi', oczekujeOd: 300, nowa: true, kontakt: 'anna@firma.pl', organizacja: 'firma.pl',
    ostatnia: { kiedy: 300, kierunek: 'oni', fragment: '' }, wiadomosci: 3, przypisana: null, kategoriaGmail: null, zmieniono: 5, ...n,
  })

  it('wyścig: ktoś w trakcie zapisał świeższy stan wątku - nie nadpisujemy go starszym', async () => {
    dane.czytajSprawy.mockResolvedValueOnce(new Map()).mockResolvedValueOnce(new Map([['t1', zapisana({})]]))
    g.watek.mockResolvedValue(watek('t1', [['anna@firma.pl', 100]]))
    expect(await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: true })).toBe(0)
    expect(zapisane().sprawy).toEqual([])
  })

  it('wyścig: zapis w trakcie, ale nasz wątek nowszy - status liczony od zapisanego stanu', async () => {
    dane.czytajSprawy
      .mockResolvedValueOnce(new Map())
      .mockResolvedValueOnce(new Map([['t1', zapisana({ status: 'w-toku', oczekujeOd: null, nowa: false, ostatnia: { kiedy: 50, kierunek: 'oni', fragment: '' }, przypisana: 'Jula' })]]))
    g.watek.mockResolvedValue(watek('t1', [['anna@firma.pl', 50], ['anna@firma.pl', 100]]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: true })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'w-toku', oczekujeOd: null, nowa: true, przypisana: 'Jula' })
  })

  it('pusta lista - nic nie zapisuje', async () => {
    expect(await przetworzWatki(g as never, [], { teraz: TERAZ, import: false })).toBe(0)
    expect(dane.zapiszWynik).not.toHaveBeenCalled()
  })
})

describe('synchronizuj', () => {
  it('synchronizuj przy wyłączonej synchronizacji nie dotyka Gmaila', async () => {
    dane.czytajUstawienia.mockResolvedValue(wylaczona)
    expect(await synchronizuj(TERAZ)).toEqual({ stan: 'wylaczona' })
    expect(g.historia).not.toHaveBeenCalled()
    expect(dane.wezDzierzawe).not.toHaveBeenCalled()
  })

  it('niepołączona albo zajęta - nic nie robi', async () => {
    dane.czytajStan.mockResolvedValueOnce(null)
    expect(await synchronizuj(TERAZ)).toEqual({ stan: 'niepolaczona' })
    dane.wezDzierzawe.mockResolvedValueOnce(false)
    expect(await synchronizuj(TERAZ)).toEqual({ stan: 'zajete' })
    expect(g.historia).not.toHaveBeenCalled()
  })

  it('historia od zapamiętanego punktu, zmienione wątki, nowy punkt; token odszyfrowany', async () => {
    g.historia.mockResolvedValueOnce({ history: [{ messagesAdded: [{ message: { threadId: 't1' } }] }], nextPageToken: 'p2', historyId: '150' })
    g.historia.mockResolvedValueOnce({ history: [{ messagesAdded: [{ message: { threadId: 't2' } }] }], historyId: '160' })
    g.watek.mockImplementation(async (id: string) => watek(id, [['anna@firma.pl', 100]]))
    expect(await synchronizuj(TERAZ)).toEqual({ stan: 'zrobione', watki: 2 })
    expect(utworzonyZ).toHaveBeenCalledWith('refresh')
    expect(g.historia.mock.calls).toEqual([['100', null], ['100', 'p2']])
    expect(dane.zapiszStan).toHaveBeenCalledWith(expect.objectContaining({ historyId: '160' }))
  })

  it('zgłoszenie w trakcie - druga runda od nowego punktu', async () => {
    dane.zwolnijDzierzawe.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    g.historia.mockResolvedValueOnce({ history: [], historyId: '150' }).mockResolvedValueOnce({ history: [], historyId: '170' })
    await synchronizuj(TERAZ)
    expect(g.historia.mock.calls.map((c) => c[0])).toEqual(['100', '150'])
    expect(dane.zapiszStan).toHaveBeenLastCalledWith(expect.objectContaining({ historyId: '170' }))
  })

  it('za stara historia - przegląd 30 dni i punkt z profilu', async () => {
    g.historia.mockRejectedValue(new BladSkrzynki('historia-za-stara', '404'))
    g.profil.mockResolvedValue({ emailAddress: NASZ, historyId: '999' })
    g.listaWatkow.mockResolvedValue({ threads: [{ id: 't9' }] })
    g.watek.mockResolvedValue(watek('t9', [['anna@firma.pl', 100]]))
    expect(await synchronizuj(TERAZ)).toEqual({ stan: 'zrobione', watki: 1 })
    expect(g.listaWatkow).toHaveBeenCalledWith('newer_than:30d', null)
    expect(dane.zapiszStan).toHaveBeenCalledWith(expect.objectContaining({ historyId: '999' }))
  })

  it('odwołany dostęp - stan rozłączona, dzierżawa zwolniona', async () => {
    g.historia.mockRejectedValue(new BladSkrzynki('rozlaczona', '401'))
    expect(await synchronizuj(TERAZ)).toEqual({ stan: 'rozlaczona' })
    expect(dane.zapiszStan).toHaveBeenCalledWith({ dzierzawaDo: 0 })
    expect(dane.zapiszStan).toHaveBeenCalledWith({ polaczona: false })
  })

  it('inny błąd - dzierżawa zwolniona, wyjątek dalej', async () => {
    g.historia.mockRejectedValue(new BladSkrzynki('inny', '500'))
    await expect(synchronizuj(TERAZ)).rejects.toBeInstanceOf(BladSkrzynki)
    expect(dane.zapiszStan).toHaveBeenCalledWith({ dzierzawaDo: 0 })
  })
})

describe('importujStrone', () => {
  it('importujStrone przy wyłączonej synchronizacji rzuca wylaczona', async () => {
    dane.czytajUstawienia.mockResolvedValue(wylaczona)
    await expect(importujStrone(null, TERAZ)).rejects.toMatchObject({ rodzaj: 'wylaczona' })
    expect(g.listaWatkow).not.toHaveBeenCalled()
  })

  it('strona po stronie; stare wątki do archiwum; postęp w stanie', async () => {
    g.listaWatkow.mockResolvedValueOnce({ threads: [{ id: 'stary' }, { id: 'nowy' }], nextPageToken: 'p2', resultSizeEstimate: 230 })
    g.watek.mockImplementation(async (id: string) => watek(id, [['anna@firma.pl', id === 'stary' ? TERAZ - 40 * 86_400_000 : TERAZ - 86_400_000]]))
    expect(await importujStrone(null, TERAZ)).toEqual({ nastepnaStrona: 'p2', zrobione: 2, razem: 230 })
    expect(g.listaWatkow).toHaveBeenCalledWith('newer_than:365d', null)
    expect(zapisane().sprawy.map((s) => s.status)).toEqual(['zalatwiona', 'do-odpowiedzi'])
    expect(dane.zapiszStan).toHaveBeenCalledWith({ import: { trwa: true, zrobione: 2, razem: 230, strona: 'p2' } })

    dane.czytajStan.mockResolvedValue(stan({ import: { trwa: true, zrobione: 2, razem: 230, strona: 'p2' } }))
    g.listaWatkow.mockResolvedValueOnce({ threads: [{ id: 'trzeci' }] })
    expect(await importujStrone('p2', TERAZ)).toEqual({ nastepnaStrona: null, zrobione: 3, razem: 230 })
    expect(dane.zapiszStan).toHaveBeenLastCalledWith({ import: { trwa: false, zrobione: 3, razem: 230, strona: null } })
  })

  it('odwołany dostęp w trakcie - rozłączona i wyjątek', async () => {
    g.listaWatkow.mockRejectedValue(new BladSkrzynki('rozlaczona', '401'))
    await expect(importujStrone(null, TERAZ)).rejects.toMatchObject({ rodzaj: 'rozlaczona' })
    expect(dane.zapiszStan).toHaveBeenCalledWith({ polaczona: false })
  })
})

const ANNA = 'anna@samorzad.ue.wroc.pl'
const STUDENT = '202015@student.ue.wroc.pl'
const ZESPOL = [{ imie: 'Anna', adresy: [ANNA], obszary: ['Dni Adaptacyjne'], kategorie: [] }]

/** Wątek z pełną kontrolą nad nagłówkami: To, Cc, temat, Reply-To, etykiety, dowolne inne. */
function watekZ(id: string, ws: { od: string; kiedy: number; to?: string; cc?: string; temat?: string; replyTo?: string; etykiety?: string[]; naglowki?: { name: string; value: string }[] }[]): WatekApi {
  return {
    id,
    messages: ws.map((m, i) => ({
      id: `${id}-${i}`,
      internalDate: String(m.kiedy),
      labelIds: m.etykiety ?? ['INBOX'],
      snippet: 'treść',
      payload: {
        headers: [
          { name: 'From', value: m.od },
          { name: 'To', value: m.to ?? NASZ },
          { name: 'Subject', value: m.temat ?? 'Obecność na Dniach Adaptacyjnych' },
          ...(m.cc ? [{ name: 'Cc', value: m.cc }] : []),
          ...(m.replyTo ? [{ name: 'Reply-To', value: m.replyTo }] : []),
          ...(m.naglowki ?? []),
        ],
      },
    })),
  }
}

const zapisanaZ = (id: string, n: Partial<Sprawa> = {}): Sprawa => ({ ...PUSTE_POLA_SPRAWY,
  id, temat: 'Obecność', status: 'do-odpowiedzi', oczekujeOd: 100, nowa: false, kontakt: STUDENT, organizacja: null,
  ostatnia: { kiedy: 100, kierunek: 'oni', fragment: '' }, wiadomosci: 1, przypisana: null, kategoriaGmail: null, zmieniono: 1, ...n,
})

describe('przetworzWatki - kategorie i przekazania', () => {
  it('nowa sprawa od studenta dostaje kategorię studenci i wpis próbny etykiety', async () => {
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100, etykiety: ['INBOX', 'Label_5'] }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ kategoria: 'studenci', regula: '6-studenci', kategorieWGmailu: ['studenci'] })
    const [wpisy] = dane.zapiszDzialania.mock.calls.at(-1)!
    expect(wpisy).toEqual([expect.objectContaining({
      watek: 't1', rodzaj: 'etykieta', wynik: 'probnie', powod: 'do-odpowiedzi, reguła 6-studenci', szczegoly: 'dodaj „DO ODPOWIEDZI”',
    })])
  })

  it('kategoria spoza spraw: wpis próbny zdejmuje też INBOX', async () => {
    g.watek.mockResolvedValue(watekZ('t1', [{ od: 'notifications@github.com', kiedy: 100 }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(dane.zapiszDzialania.mock.calls.at(-1)![0][0].szczegoly).toBe('dodaj „Systemy/GitHub CI”, zdejmij INBOX')
  })

  it('kategoria ręczna nie zmienia się przy nowej wiadomości', async () => {
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', zapisanaZ('t1', { kategoria: 'oferta', kategoriaReczna: true, regula: 'reczna' })]]))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100 }, { od: STUDENT, kiedy: 200 }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ kategoria: 'oferta', kategoriaReczna: true, regula: 'reczna' })
    expect(dane.zapiszDzialania).not.toHaveBeenCalled()
  })

  it('ustalona kategoria zostaje, nieokreslona liczona od nowa', async () => {
    dane.czytajSprawy.mockResolvedValue(new Map([
      ['t1', zapisanaZ('t1', { kategoria: 'promocja', regula: '8-promocja' })],
      ['t2', zapisanaZ('t2', { kategoria: 'nieokreslona', regula: '10-reszta' })],
    ]))
    g.watek.mockImplementation(async (id: string) => watekZ(id, [{ od: STUDENT, kiedy: 100 }, { od: STUDENT, kiedy: 200 }]))
    await przetworzWatki(g as never, ['t1', 't2'], { teraz: TERAZ, import: false })
    const s = zapisane().sprawy
    expect(s.find((x) => x.id === 't1')!.kategoria).toBe('promocja')
    expect(s.find((x) => x.id === 't2')!.kategoria).toBe('studenci')
  })

  it('przekazanie w synchronizacji ustawia w-toku, a odpowiedź Anny wraca do czeka-na-nich', async () => {
    dane.czytajUstawienia.mockResolvedValue({ ...USTAWIENIA, zespol: ZESPOL })
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100 }, { od: NASZ, kiedy: 200, to: STUDENT, cc: ANNA }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    const po = zapisane().sprawy[0]
    expect(po).toMatchObject({ status: 'w-toku', przypisana: 'Anna', przypisanaZrodlo: 'auto', przekazanie: { osoba: 'Anna', od: 200 } })

    dane.czytajSprawy.mockResolvedValue(new Map([['t1', po]]))
    g.watek.mockResolvedValue(watekZ('t1', [
      { od: STUDENT, kiedy: 100 }, { od: NASZ, kiedy: 200, to: STUDENT, cc: ANNA }, { od: ANNA, kiedy: 300, to: STUDENT, cc: NASZ },
    ]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'czeka-na-nich', przekazanie: null, przypisana: 'Anna' })
  })

  it('nieczytelne ustawienia nie kasują przekazania ani przypisania auto', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const pop = zapisanaZ('t1', {
      status: 'w-toku', oczekujeOd: null, przypisana: 'Anna', przypisanaZrodlo: 'auto', przekazanie: { osoba: 'Anna', od: 200 },
      ostatnia: { kiedy: 200, kierunek: 'my', fragment: '' },
    })
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', pop]]))
    dane.czytajUstawienia.mockRejectedValue(new Error('firestore'))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100 }, { od: NASZ, kiedy: 200, to: STUDENT, cc: ANNA }, { od: STUDENT, kiedy: 300 }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'w-toku', przypisana: 'Anna', przypisanaZrodlo: 'auto', przekazanie: { osoba: 'Anna', od: 200 } })
  })

  it('formularz: kontakt z Reply-To, sprawa czeka na odpowiedź', async () => {
    g.watek.mockResolvedValue(watekZ('t1', [{ od: NASZ, kiedy: TERAZ - 1000, temat: '[Formularz kontaktowy] Legitymacja', replyTo: STUDENT }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'do-odpowiedzi', kontakt: STUDENT, kategoria: 'studenci', regula: '2-formularz' })
  })

  it('błąd listy etykiet nie zatrzymuje synchronizacji', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    g.etykiety.mockRejectedValue(new Error('labels'))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100, etykiety: ['Label_5'] }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0].kategorieWGmailu).toEqual([])
  })

  it('błąd listy etykiet zostawia zapisane kategorieWGmailu - nie czyści porównania', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', zapisanaZ('t1', { kategoria: 'studenci', kategorieWGmailu: ['studenci'] })]]))
    g.etykiety.mockRejectedValue(new Error('labels'))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100, etykiety: ['Label_5'] }, { od: STUDENT, kiedy: 200, etykiety: ['Label_5'] }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0].kategorieWGmailu).toEqual(['studenci'])
  })

  it('tryb „wykonaj” etykiet (ręczna edycja Firestore) nie zatrzymuje synchronizacji - wpis błędu, Gmail bez zmian', async () => {
    dane.czytajUstawienia.mockResolvedValue({ ...USTAWIENIA, przelaczniki: { ...DOMYSLNE_PRZELACZNIKI, trybProbny: false, etykiety: true } })
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100 }]))
    expect(await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })).toBe(1)
    expect(zapisane().sprawy[0].kategoria).toBe('studenci')
    expect(dane.zapiszDzialania.mock.calls.at(-1)![0]).toEqual([expect.objectContaining({
      rodzaj: 'etykieta', wynik: 'blad', powod: 'do-odpowiedzi, reguła 6-studenci - brak zgody Google na zmiany w Gmailu',
    })])
  })

  it('koniec przekazania na wątku z masowym początkiem - czeka-na-nich, nie do-przejrzenia', async () => {
    const FIRMA = 'marketing@firma.pl'
    const wypis = [{ name: 'List-Unsubscribe', value: '<mailto:wypisz@firma.pl>' }]
    dane.czytajUstawienia.mockResolvedValue({ ...USTAWIENIA, zespol: ZESPOL })
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', zapisanaZ('t1', {
      status: 'w-toku', oczekujeOd: null, kontakt: FIRMA, przypisana: 'Anna', przypisanaZrodlo: 'auto', przekazanie: { osoba: 'Anna', od: 200 },
      ostatnia: { kiedy: 200, kierunek: 'my', fragment: '' }, wiadomosci: 2,
    })]]))
    g.watek.mockResolvedValue(watekZ('t1', [
      { od: FIRMA, kiedy: 100, naglowki: wypis }, { od: NASZ, kiedy: 200, to: FIRMA, cc: ANNA }, { od: ANNA, kiedy: 300, to: FIRMA, cc: NASZ },
    ]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'czeka-na-nich', przekazanie: null })
  })
})

describe('przeliczZgloszenia', () => {
  const ustaw = (sprawy: Sprawa[], watki: Record<string, WatekApi>) => {
    dane.czytajUstawienia.mockResolvedValue({ ...USTAWIENIA, zespol: ZESPOL })
    dane.wszystkieSprawy.mockResolvedValue(sprawy)
    dane.czytajSprawy.mockResolvedValue(new Map(sprawy.map((s) => [s.id, s])))
    g.watek.mockImplementation(async (id: string) => watki[id])
  }
  const zPrzekazaniem = (id: string) => watekZ(id, [{ od: STUDENT, kiedy: 100 }, { od: NASZ, kiedy: 200, to: STUDENT, cc: ANNA }])

  it('przeliczZgloszenia nie zmienia statusów zalatwiona, pominieta, do-przejrzenia, w-toku', async () => {
    const statusy = ['zalatwiona', 'pominieta', 'do-przejrzenia', 'w-toku'] as const
    ustaw(
      statusy.map((s, i) => zapisanaZ(`t${i}`, { status: s, oczekujeOd: null, ostatnia: { kiedy: 200, kierunek: 'my', fragment: '' } })),
      Object.fromEntries(statusy.map((_, i) => [`t${i}`, zPrzekazaniem(`t${i}`)])),
    )
    await przeliczZgloszenia(TERAZ)
    expect(zapisane().sprawy.map((s) => s.status)).toEqual([...statusy])
    expect(zapisane().sprawy.every((s) => s.kategoria === 'studenci')).toBe(true)
  })

  it('przeliczZgloszenia: czeka-na-nich z trwającym przekazaniem daje w-toku', async () => {
    ustaw([zapisanaZ('t1', { status: 'czeka-na-nich', oczekujeOd: null, przypisana: 'Jula', przypisanaZrodlo: 'reczne' })], { t1: zPrzekazaniem('t1') })
    await przeliczZgloszenia(TERAZ)
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'w-toku', przekazanie: { osoba: 'Anna', od: 200 }, przypisana: 'Jula', przypisanaZrodlo: 'reczne' })
  })

  it('przeliczZgloszenia: formularz w czeka-na-nich bez odpowiedzi daje do-odpowiedzi', async () => {
    const f = watekZ('t1', [{ od: NASZ, kiedy: 150, temat: '[Formularz kontaktowy] Pytanie', replyTo: STUDENT }])
    ustaw([zapisanaZ('t1', { status: 'czeka-na-nich', oczekujeOd: null })], { t1: f })
    await przeliczZgloszenia(TERAZ)
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'do-odpowiedzi', oczekujeOd: 150, kontakt: STUDENT })
  })

  it('przeliczZgloszenia: formularz z naszą odpowiedzią zostaje w czeka-na-nich', async () => {
    const f = watekZ('t1', [
      { od: NASZ, kiedy: 150, temat: '[Formularz kontaktowy] Pytanie', replyTo: STUDENT },
      { od: NASZ, kiedy: 250, to: STUDENT, temat: 'Re: [Formularz kontaktowy] Pytanie' },
    ])
    ustaw([zapisanaZ('t1', { status: 'czeka-na-nich', oczekujeOd: null })], { t1: f })
    await przeliczZgloszenia(TERAZ)
    expect(zapisane().sprawy[0].status).toBe('czeka-na-nich')
  })

  it('przeliczZgloszenia: nowa wiadomość studenta po ostatniej znanej - do-odpowiedzi, nie zgubiona', async () => {
    const w = watekZ('t1', [{ od: STUDENT, kiedy: 100 }, { od: NASZ, kiedy: 200, to: STUDENT }, { od: STUDENT, kiedy: 300 }])
    ustaw([zapisanaZ('t1', { status: 'czeka-na-nich', oczekujeOd: null, ostatnia: { kiedy: 200, kierunek: 'my', fragment: '' } })], { t1: w })
    await przeliczZgloszenia(TERAZ)
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'do-odpowiedzi', oczekujeOd: 300 })
  })

  it('przeliczZgloszenia przy wyłączonej synchronizacji nic nie czyta i nie podbija wersji', async () => {
    ustaw([zapisanaZ('t1')], { t1: watekZ('t1', [{ od: STUDENT, kiedy: 100 }]) })
    dane.czytajUstawienia.mockResolvedValue(wylaczona)
    expect(await przeliczZgloszenia(TERAZ)).toBe(0)
    expect(g.watek).not.toHaveBeenCalled()
    expect(dane.zapiszStan).not.toHaveBeenCalled()
  })

  it('przeliczZgloszenia zapisuje wersjaDanych 4', async () => {
    ustaw([zapisanaZ('t1')], { t1: watekZ('t1', [{ od: STUDENT, kiedy: 100 }]) })
    expect(await przeliczZgloszenia(TERAZ)).toBe(1)
    expect(dane.zapiszStan).toHaveBeenCalledWith({ wersjaDanych: 5, przeliczenieOd: null })
  })

  it('przeliczZgloszenia idzie partiami: postęp po każdej partii, przy końcu budżetu przerywa, kolejne wejście rusza dalej', async () => {
    const sprawy = ['t1', 't2', 't3'].map((id) => zapisanaZ(id))
    ustaw(sprawy, Object.fromEntries(sprawy.map((s) => [s.id, watekZ(s.id, [{ od: STUDENT, kiedy: 100 }])])))
    expect(await przeliczZgloszenia(TERAZ, { partia: 2, budzetMs: 0 })).toBe(2)
    expect(dane.zapiszWynik).toHaveBeenCalledTimes(1)
    expect(dane.zapiszStan).toHaveBeenCalledWith({ przeliczenieOd: 't2' })
    expect(dane.zapiszStan).not.toHaveBeenCalledWith(expect.objectContaining({ wersjaDanych: 5 }))

    dane.czytajStan.mockResolvedValue(stan({ przeliczenieOd: 't2' }))
    expect(await przeliczZgloszenia(TERAZ, { partia: 2, budzetMs: 0 })).toBe(1)
    expect(zapisane().sprawy.map((s) => s.id)).toEqual(['t3'])
    expect(dane.zapiszStan).toHaveBeenCalledWith({ wersjaDanych: 5, przeliczenieOd: null })
  })

  it('przeliczZgloszenia bierze dzierżawę synchronizacji i zwalnia ją na końcu', async () => {
    ustaw([zapisanaZ('t1')], { t1: watekZ('t1', [{ od: STUDENT, kiedy: 100 }]) })
    await przeliczZgloszenia(TERAZ)
    expect(dane.wezDzierzawe).toHaveBeenCalledTimes(1)
    expect(dane.zapiszStan).toHaveBeenLastCalledWith({ dzierzawaDo: 0 })
  })

  it('przeliczZgloszenia przy zajętej dzierżawie nic nie czyta i nie zwalnia cudzej dzierżawy', async () => {
    ustaw([zapisanaZ('t1')], { t1: watekZ('t1', [{ od: STUDENT, kiedy: 100 }]) })
    dane.wezDzierzawe.mockResolvedValue(false)
    expect(await przeliczZgloszenia(TERAZ)).toBe(0)
    expect(g.watek).not.toHaveBeenCalled()
    expect(dane.zapiszStan).not.toHaveBeenCalled()
  })

  it('przeliczZgloszenia zwalnia dzierżawę także po błędzie Gmaila', async () => {
    ustaw([zapisanaZ('t1')], {})
    g.watek.mockRejectedValue(new BladSkrzynki('limit', '429'))
    await expect(przeliczZgloszenia(TERAZ)).rejects.toMatchObject({ rodzaj: 'limit' })
    expect(dane.zapiszStan).toHaveBeenLastCalledWith({ dzierzawaDo: 0 })
  })

  it('niepołączona skrzynka - błąd, wersja danych bez zmian', async () => {
    dane.czytajStan.mockResolvedValue(stan({ polaczona: false }))
    await expect(przeliczZgloszenia(TERAZ)).rejects.toMatchObject({ rodzaj: 'rozlaczona' })
    expect(dane.zapiszStan).not.toHaveBeenCalled()
  })

  it('ani synchronizacja, ani przeliczenie nie wołają metod modyfikujących Gmail', async () => {
    ustaw([zapisanaZ('t1')], { t1: zPrzekazaniem('t1') })
    g.historia.mockResolvedValue({ history: [{ messagesAdded: [{ message: { threadId: 't1' } }] }], historyId: '101' })
    await przeliczZgloszenia(TERAZ)
    await synchronizuj(TERAZ)
    for (const m of ['wyslij', 'obserwuj', 'zatrzymaj', 'watekDoOdpowiedzi'] as const) expect(g[m]).not.toHaveBeenCalled()
  })
})

describe('polaczSkrzynke', () => {
  beforeEach(() => {
    wymienKod.mockResolvedValue({ refreshToken: 'refresh-2', dostep: 'dostep', zakresy: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.send'] })
    g.obserwuj.mockResolvedValue({ historyId: '500', expiration: '1792000000000' })
  })

  it('inne konto - nic nie zapisuje', async () => {
    g.profil.mockResolvedValue({ emailAddress: 'ktos@gmail.com', historyId: '1' })
    expect(await polaczSkrzynke('KOD')).toBe('inne-konto')
    expect(dane.zapiszStan).not.toHaveBeenCalled()
    expect(g.obserwuj).not.toHaveBeenCalled()
  })

  it('zgoda bez wysyłki - nic nie zapisuje, prosi o pełną zgodę', async () => {
    wymienKod.mockResolvedValue({ refreshToken: 'r', dostep: 'd', zakresy: ['https://www.googleapis.com/auth/gmail.readonly'] })
    g.profil.mockResolvedValue({ emailAddress: NASZ, historyId: '1' })
    expect(await polaczSkrzynke('KOD')).toBe('brak-wysylki')
    expect(dane.zapiszStan).not.toHaveBeenCalled()
  })

  it('pierwsze połączenie: zaszyfrowany token, obserwacja, punkt historii z obserwacji, import do zrobienia', async () => {
    dane.czytajStan.mockResolvedValue(null)
    g.profil.mockResolvedValue({ emailAddress: 'Kontakt@samorzad.ue.wroc.pl', historyId: '1' })
    expect(await polaczSkrzynke('KOD')).toBe('ok')
    expect(utworzonyZ).toHaveBeenCalledWith('refresh-2', 'dostep')
    expect(g.obserwuj).toHaveBeenCalledWith('projects/deck-samorzad/topics/skrzynka', false)
    expect(dane.zapiszStan).toHaveBeenCalledWith(expect.objectContaining({
      email: 'Kontakt@samorzad.ue.wroc.pl', token: 'enc:refresh-2', polaczona: true, historyId: '500', watchWygasa: 1792000000000,
      dzierzawaDo: 0, doPowtorki: false, import: { trwa: true, zrobione: 0, razem: 0, strona: null },
    }))
  })

  it('ponowne połączenie: punkt historii i import z poprzedniego stanu', async () => {
    dane.czytajStan.mockResolvedValue(stan({ polaczona: false, historyId: '120', import: { trwa: false, zrobione: 900, razem: 900, strona: null } }))
    g.profil.mockResolvedValue({ emailAddress: NASZ, historyId: '1' })
    await polaczSkrzynke('KOD')
    expect(dane.zapiszStan).toHaveBeenCalledWith(expect.objectContaining({ historyId: '120', import: { trwa: false, zrobione: 900, razem: 900, strona: null } }))
  })

  it('ponowne połączenie samej skrzynki - kalendarz zaznaczony tylko, gdy nowy token go obejmuje', async () => {
    g.profil.mockResolvedValue({ emailAddress: NASZ, historyId: '1' })
    await polaczSkrzynke('KOD')
    expect(dane.zapiszStan).toHaveBeenLastCalledWith(expect.objectContaining({ kalendarz: false }))
    wymienKod.mockResolvedValue({ refreshToken: 'r', dostep: 'd', zakresy: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/calendar.events'] })
    await polaczSkrzynke('KOD')
    expect(dane.zapiszStan).toHaveBeenLastCalledWith(expect.objectContaining({ kalendarz: true }))
  })

  it('ponowne połączenie samej skrzynki - dysk zaznaczony tylko, gdy nowy token go obejmuje', async () => {
    g.profil.mockResolvedValue({ emailAddress: NASZ, historyId: '1' })
    await polaczSkrzynke('KOD')
    expect(dane.zapiszStan).toHaveBeenLastCalledWith(expect.objectContaining({ dysk: false }))
    wymienKod.mockResolvedValue({ refreshToken: 'r', dostep: 'd', zakresy: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/drive.file'] })
    await polaczSkrzynke('KOD')
    expect(dane.zapiszStan).toHaveBeenLastCalledWith(expect.objectContaining({ dysk: true }))
  })
})

describe('odnowObserwacje', () => {
  it('odnawia watch i zapisuje termin; niepołączona - nic', async () => {
    g.obserwuj.mockResolvedValue({ historyId: '600', expiration: '1793000000000' })
    await odnowObserwacje()
    expect(dane.zapiszStan).toHaveBeenCalledWith({ watchWygasa: 1793000000000 })
    dane.czytajStan.mockResolvedValue(stan({ polaczona: false }))
    g.obserwuj.mockClear()
    await odnowObserwacje()
    expect(g.obserwuj).not.toHaveBeenCalled()
  })
})

describe('klientGmaila', () => {
  it('niepołączona - rozłączona; połączona - klient na odszyfrowanym tokenie', async () => {
    dane.czytajStan.mockResolvedValueOnce(stan({ polaczona: false }))
    await expect(klientGmaila()).rejects.toMatchObject({ rodzaj: 'rozlaczona' })
    expect(await klientGmaila()).toBe(g)
    expect(utworzonyZ).toHaveBeenLastCalledWith('refresh')
  })
})

describe('wyslijOdpowiedz', () => {
  const S = { id: 't1', status: 'do-odpowiedzi' } as Sprawa
  const doOdpowiedzi = {
    id: 't1',
    messages: [{
      id: 'm1', internalDate: '1', labelIds: ['INBOX'],
      payload: { headers: [
        { name: 'From', value: 'Anna <anna@firma.pl>' }, { name: 'To', value: NASZ },
        { name: 'Subject', value: 'Oferta' }, { name: 'Message-ID', value: '<a1@firma.pl>' },
      ] },
    }],
  }
  beforeEach(() => {
    dane.czytajUstawienia.mockResolvedValue({ ...USTAWIENIA, stopka: 'Stopka' })
    g.watekDoOdpowiedzi.mockResolvedValue(doOdpowiedzi)
    g.wyslij.mockResolvedValue({ id: 'w1', threadId: 't1' })
  })

  it('mail do adresata w tym samym wątku, ze stopką; potem automat i świeża sprawa', async () => {
    dane.czytajSprawe.mockResolvedValueOnce(S).mockResolvedValueOnce({ ...S, status: 'czeka-na-nich' })
    g.watek.mockResolvedValue(watek('t1', [['anna@firma.pl', 1], [NASZ, 2]]))
    expect(await wyslijOdpowiedz('t1', 'Dziękujemy', [], TERAZ)).toMatchObject({ status: 'czeka-na-nich' })
    const [mime, watekId] = g.wyslij.mock.calls[0]
    expect(watekId).toBe('t1')
    expect(mime).toContain('<kontakt@samorzad.ue.wroc.pl>')
    expect(mime).toContain('To: anna@firma.pl\r\n')
    expect(mime).toContain('Subject: Re: Oferta\r\n')
    expect(mime).toContain('In-Reply-To: <a1@firma.pl>\r\n')
    expect(Buffer.from(mime.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString('utf8')).toBe('Dziękujemy\r\n\r\nStopka')
    expect(zapisane().sprawy[0]).toMatchObject({ id: 't1', status: 'czeka-na-nich' })
  })

  it('stopka HTML z Ustawień - mail z wersją HTML', async () => {
    dane.czytajUstawienia.mockResolvedValue({ stopka: 'Stopka', stopkaHtml: '<p>Mikołaj</p>', pomijaneAdresy: [], pomijaneDomeny: [] })
    dane.czytajSprawe.mockResolvedValueOnce(S).mockResolvedValueOnce({ ...S, status: 'czeka-na-nich' })
    g.watek.mockResolvedValue(watek('t1', [['anna@firma.pl', 1], [NASZ, 2]]))
    await wyslijOdpowiedz('t1', 'Dziękujemy', [], TERAZ)
    const [mime] = g.wyslij.mock.calls[0]
    expect(mime).toContain('Content-Type: multipart/alternative')
    expect(mime).toContain('Content-Type: text/html; charset=UTF-8')
  })

  it('nie ma sprawy - null; nie ma do kogo - błąd; nic nie wysłane', async () => {
    dane.czytajSprawe.mockResolvedValueOnce(null)
    expect(await wyslijOdpowiedz('brak', 'x', [])).toBeNull()
    dane.czytajSprawe.mockResolvedValue(S)
    g.watekDoOdpowiedzi.mockResolvedValue({ id: 't1', messages: [] })
    await expect(wyslijOdpowiedz('t1', 'x', [])).rejects.toMatchObject({ rodzaj: 'brak-adresata' })
    expect(g.wyslij).not.toHaveBeenCalled()
  })

  it('rozłączona skrzynka - błąd rozłączenia', async () => {
    dane.czytajSprawe.mockResolvedValue(S)
    dane.czytajStan.mockResolvedValue(stan({ polaczona: false }))
    await expect(wyslijOdpowiedz('t1', 'x', [])).rejects.toMatchObject({ rodzaj: 'rozlaczona' })
  })

  it('mail poszedł, a automat statusów zawiódł - wynik to sukces, nie błąd (ponowne „Wyślij” byłoby drugim mailem)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    dane.czytajSprawe.mockResolvedValue(S)
    g.watek.mockRejectedValue(new BladSkrzynki('limit', 'Gmail 429'))
    expect(await wyslijOdpowiedz('t1', 'Dziękujemy', [], TERAZ)).toEqual(S)
    expect(g.wyslij).toHaveBeenCalledTimes(1)
  })
})

describe('rozlaczSkrzynke', () => {
  beforeEach(() => {
    g.zatrzymaj.mockResolvedValue(undefined)
    odwolajToken.mockResolvedValue(undefined)
  })

  it('zatrzymuje obserwację, odwołuje token i zostawia dane', async () => {
    await rozlaczSkrzynke(false)
    expect(utworzonyZ).toHaveBeenCalledWith('refresh')
    expect(g.zatrzymaj).toHaveBeenCalled()
    expect(odwolajToken).toHaveBeenCalledWith('refresh')
    expect(dane.rozlaczStan).toHaveBeenCalled()
    expect(dane.usunDaneSkrzynki).not.toHaveBeenCalled()
  })

  it('Google nie odpowiada - i tak usuwa dane po naszej stronie', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    g.zatrzymaj.mockRejectedValue(new Error('500'))
    odwolajToken.mockRejectedValue(new Error('400'))
    await rozlaczSkrzynke(true)
    expect(dane.usunDaneSkrzynki).toHaveBeenCalled()
    expect(dane.rozlaczStan).not.toHaveBeenCalled()
  })

  it('bez stanu - bez Google, tylko po naszej stronie', async () => {
    dane.czytajStan.mockResolvedValue(null)
    await rozlaczSkrzynke(false)
    expect(g.zatrzymaj).not.toHaveBeenCalled()
    expect(dane.rozlaczStan).toHaveBeenCalled()
  })
})

describe('poranny mail „Na dziś”', () => {
  it('nie staje się sprawą w skrzynce', async () => {
    const mail = watek('p1', [[NASZ, TERAZ - 1000, 'ktos@example.com']])
    mail.messages![0].payload!.headers!.find((h) => h.name === 'Subject')!.value = 'Na dziś w D.E.C.K.: 2 sprawy (25.12)'
    g.watek.mockImplementation(async (id: string) => (id === 'p1' ? mail : watek('t1', [['a@firma.pl', TERAZ - 1000]])))
    expect(await przetworzWatki(g as never, ['p1', 't1'], { teraz: TERAZ, import: false })).toBe(1)
    expect(dane.zapiszWynik.mock.calls[0][0].sprawy.map((x: Sprawa) => x.id)).toEqual(['t1'])
  })

  it('ten sam temat od kogoś z zewnątrz jest zwykłą sprawą', async () => {
    const mail = watek('p1', [['a@firma.pl', TERAZ - 1000]])
    mail.messages![0].payload!.headers!.find((h) => h.name === 'Subject')!.value = 'Na dziś w D.E.C.K.: oferta'
    g.watek.mockResolvedValue(mail)
    expect(await przetworzWatki(g as never, ['p1'], { teraz: TERAZ, import: false })).toBe(1)
  })

  it('wychodzi jako nowy wątek', async () => {
    dane.czytajStan.mockResolvedValue(stan())
    g.wyslij.mockResolvedValue({ id: 'm', threadId: 't' })
    await wyslijMailSystemowy({ do: 'ktos@example.com', temat: 'T', tekst: 'x', html: '<p>x</p>' })
    const [mime, watekId] = g.wyslij.mock.calls[0]
    expect(watekId).toBeNull()
    expect(mime).toContain('To: ktos@example.com')
  })
})

/** Zapis etykiet włączony naprawdę: przełącznik, bez trybu próbnego, ze zgodą Google. */
const wlacz = (p: Partial<UstawieniaSkrzynki['przelaczniki']> = { etykiety: true }, n: Partial<UstawieniaSkrzynki> = {}) => {
  dane.czytajUstawienia.mockResolvedValue({ ...USTAWIENIA, ...n, przelaczniki: { ...DOMYSLNE_PRZELACZNIKI, trybProbny: false, ...p } })
  dane.czytajStan.mockResolvedValue(stan({ zmiany: true }))
  g.etykiety.mockResolvedValue({ labels: ETYKIETY })
  g.zalozEtykiete.mockImplementation(async (name: string) => ({ id: 'Label_nowa', name }))
}
const ETYKIETY = [
  { id: 'Label_5', name: 'CRM/4 Studenci i formularz' }, { id: 'Label_14', name: 'DO ODPOWIEDZI' }, { id: 'Label_20', name: 'ZROBIONE' },
  { id: 'Label_10', name: 'Newslettery' }, { id: 'Label_12', name: 'Archiwum/Zarząd 2022-23' },
]
const WYPIS = [{ name: 'List-Unsubscribe', value: '<mailto:wypisz@firma.pl>' }]
const GOTOWA = { ...DOMYSLNA_ZWROTKA, zatwierdzona: true, linkRodo: 'https://samorzad.ue.wroc.pl/rodo' }
const dziennik = () => dane.zapiszDzialania.mock.calls.flatMap((c) => c[0] as { rodzaj: string; wynik: string; powod: string; szczegoly: string }[])

describe('etykiety w Gmailu (E3)', () => {
  it('tryb próbny z włączonymi przełącznikami i zgodą: ani jednej zmiany w Gmailu', async () => {
    wlacz({ trybProbny: true, etykiety: true, autozwrotka: true, szkice: true }, { zwrotka: GOTOWA })
    g.watek.mockImplementation(async (id: string) => watekZ(id, [{ od: STUDENT, kiedy: TERAZ - 1000 }]))
    dane.czytajSprawy.mockResolvedValueOnce(new Map()).mockResolvedValueOnce(new Map())
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', zapisanaZ('t1', { status: 'zalatwiona', oczekujeOd: null })]]))
    expect(await pokazWGmailu(['t1'], undefined, TERAZ)).toBe(0)
    dane.wszystkieSprawy.mockResolvedValue([zapisanaZ('t1')])
    await dogonEtykiety(TERAZ)
    for (const f of [g.zmienEtykiety, g.zalozEtykiete, g.wyslij, g.utworzSzkic]) expect(f).not.toHaveBeenCalled()
    expect(dziennik().map((d) => [d.rodzaj, d.wynik])).toEqual([['etykieta', 'probnie'], ['autozwrotka', 'probnie'], ['etykieta', 'probnie']])
  })

  it('nowa sprawa dostaje etykiety stanu i kategorii, a stan Gmaila zapisuje się przy sprawie', async () => {
    wlacz()
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100 }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(g.zmienEtykiety).toHaveBeenCalledWith('t1', ['Label_14', 'Label_5'], [])
    expect(dane.zapiszGmail).toHaveBeenCalledWith([{ id: 't1', gmail: { status: 'do-odpowiedzi', stany: ['do-odpowiedzi'], kategorie: ['studenci'] } }])
  })

  it('newsletter do pominiętych i z Odebranych; mail z uczelni z tym samym nagłówkiem zostaje', async () => {
    wlacz()
    g.watek.mockImplementation(async (id: string) => watekZ(id, [{ od: id === 'news' ? 'a@firma.pl' : 'dziekanat@ue.wroc.pl', kiedy: 100, naglowki: WYPIS }]))
    await przetworzWatki(g as never, ['news', 'uczelnia'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy.map((s) => s.status)).toEqual(['pominieta', 'do-przejrzenia'])
    expect(g.zmienEtykiety).toHaveBeenCalledWith('news', ['Label_10'], ['INBOX'])
    expect(g.zmienEtykiety).not.toHaveBeenCalledWith('uczelnia', expect.anything(), expect.arrayContaining(['INBOX']))
  })

  it('przy wyłączonych etykietach newsletter też nie wchodzi do kolejki, a Gmail zostaje bez zmian', async () => {
    wlacz({ trybProbny: true, etykiety: false })
    g.watek.mockResolvedValue(watekZ('news', [{ od: 'a@firma.pl', kiedy: 100, naglowki: WYPIS }]))
    await przetworzWatki(g as never, ['news'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0].status).toBe('pominieta')
    expect(g.zmienEtykiety).not.toHaveBeenCalled()
  })

  it('ZROBIONE nadane w Gmailu zamyka sprawę, a własna zmiana nie wraca echem', async () => {
    wlacz()
    const pop = zapisanaZ('t1', { kategoria: 'studenci', gmail: { status: 'do-odpowiedzi', stany: ['do-odpowiedzi'], kategorie: ['studenci'] } })
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', pop]]))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100, etykiety: ['INBOX', 'Label_14', 'Label_5', 'Label_20'] }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    const po = zapisane().sprawy[0]
    expect(po).toMatchObject({ status: 'zalatwiona', oczekujeOd: null })
    expect(g.zmienEtykiety).toHaveBeenCalledWith('t1', [], ['Label_14', 'INBOX'])

    g.zmienEtykiety.mockClear()
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', { ...po, gmail: dane.zapiszGmail.mock.calls.at(-1)![0][0].gmail }]]))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100, etykiety: ['Label_5', 'Label_20'] }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0].status).toBe('zalatwiona')
    expect(g.zmienEtykiety).not.toHaveBeenCalled()
  })

  it('nowa wiadomość po ZROBIONE otwiera sprawę i przywraca etykietę', async () => {
    wlacz()
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', zapisanaZ('t1', {
      status: 'zalatwiona', oczekujeOd: null, kategoria: 'studenci', gmail: { status: 'zalatwiona', stany: ['zrobione'], kategorie: ['studenci'] },
    })]]))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100, etykiety: ['Label_5', 'Label_20'] }, { od: STUDENT, kiedy: 200 }]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'do-odpowiedzi', oczekujeOd: 200 })
    expect(g.zmienEtykiety).toHaveBeenCalledWith('t1', ['Label_14'], ['Label_20'])
  })

  it('błąd Gmaila: wpis w dzienniku, sprawa zapisana, stan Gmaila nie - cron ponowi', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    wlacz()
    g.zmienEtykiety.mockRejectedValue(new BladSkrzynki('inny', '500'))
    g.watek.mockResolvedValue(watekZ('t1', [{ od: STUDENT, kiedy: 100 }]))
    expect(await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })).toBe(1)
    expect(dane.zapiszGmail).not.toHaveBeenCalled()
    expect(dziennik()[0]).toMatchObject({ wynik: 'blad' })
  })

  it('brakującą etykietę CZEKAMY zakłada raz dla wielu spraw', async () => {
    wlacz()
    const ids = ['a', 'b', 'c']
    dane.czytajSprawy.mockResolvedValue(new Map(ids.map((id) => [id, zapisanaZ(id, { status: 'czeka-na-nich', oczekujeOd: null, kategoria: 'studenci' })])))
    g.watek.mockImplementation(async (id: string) => watekZ(id, [{ od: STUDENT, kiedy: 100, etykiety: ['INBOX', 'Label_14', 'Label_5'] }]))
    expect(await pokazWGmailu(ids, undefined, TERAZ)).toBe(3)
    expect(g.zalozEtykiete.mock.calls).toEqual([['CZEKAMY']])
    expect(g.zmienEtykiety).toHaveBeenCalledWith('a', ['Label_nowa'], ['Label_14', 'INBOX'])
  })

  it('raport niczego nie zapisuje, a uzgodnienie bez włączonych etykiet odmawia', async () => {
    dane.wszystkieSprawy.mockResolvedValue([zapisanaZ('t1'), zapisanaZ('stara', { status: 'zalatwiona' })])
    g.listaWatkow.mockResolvedValue({ threads: [{ id: 't2' }] })
    g.watek.mockImplementation(async (id: string) => watekZ(id, [{ od: STUDENT, kiedy: 100 }]))
    // Sama lista nie czyta wątków: czytanie kosztuje limit Gmaila i idzie partiami.
    expect(await watkiDoUzgodnienia()).toEqual(['t1', 't2'])
    expect(g.watek).not.toHaveBeenCalled()
    expect((await raportUzgodnienia(['t1', 't2'], TERAZ)).map((p) => p.id)).toEqual(['t1', 't2'])
    for (const f of [dane.zapiszWynik, dane.zapiszDzialania, dane.zapiszGmail, dane.nadajNumery, g.zmienEtykiety, g.wyslij]) expect(f).not.toHaveBeenCalled()
    await expect(uzgodnij(['t1'], TERAZ)).rejects.toMatchObject({ rodzaj: 'wylaczona' })
  })

  it('historia ze zmianami etykiet tylko przy włączonym zapisie; UNREAD nic nie znaczy', async () => {
    wlacz()
    g.historia.mockResolvedValue({
      history: [
        { labelsAdded: [{ message: { threadId: 't1' }, labelIds: ['Label_20'] }] },
        { labelsRemoved: [{ message: { threadId: 't2' }, labelIds: ['UNREAD'] }] },
      ],
      historyId: '150',
    })
    g.watek.mockImplementation(async (id: string) => watekZ(id, [{ od: STUDENT, kiedy: 100 }]))
    await synchronizuj(TERAZ)
    expect(g.historia).toHaveBeenCalledWith('100', null, true)
    expect(g.watek.mock.calls).toEqual([['t1']])
  })

  it('zgoda na zmiany podmienia token i zachowuje flagi; bez zakresu nic nie zapisuje', async () => {
    const G = 'https://www.googleapis.com/auth/'
    g.profil.mockResolvedValue({ emailAddress: NASZ, historyId: '1' })
    wymienKod.mockResolvedValue({ refreshToken: 'nowy', dostep: 'd', zakresy: [`${G}gmail.readonly`, `${G}gmail.send`] })
    expect(await polaczZmiany('k')).toBe('brak-zmian')
    expect(dane.zapiszStan).not.toHaveBeenCalled()
    wymienKod.mockResolvedValue({ refreshToken: 'nowy', dostep: 'd', zakresy: ['gmail.readonly', 'gmail.send', 'gmail.modify', 'drive.file'].map((z) => G + z) })
    expect(await polaczZmiany('k')).toBe('ok')
    expect(dane.zapiszStan).toHaveBeenCalledWith({ token: 'enc:nowy', zmiany: true, dysk: true, kalendarz: false })
  })

  it('zgoda na zmiany czeka, gdy Gmail ogranicza tempo - kod zgody jest jednorazowy', async () => {
    vi.useFakeTimers()
    try {
      const G = 'https://www.googleapis.com/auth/'
      wymienKod.mockResolvedValue({ refreshToken: 'nowy', dostep: 'd', zakresy: ['gmail.readonly', 'gmail.send', 'gmail.modify'].map((z) => G + z) })
      const limit = new BladSkrzynki('limit', 'Gmail 403')
      g.profil.mockRejectedValueOnce(limit).mockResolvedValue({ emailAddress: NASZ, historyId: '1' })
      const wynik = polaczZmiany('k')
      await vi.runAllTimersAsync()
      expect(await wynik).toBe('ok')
      expect(wymienKod).toHaveBeenCalledTimes(1)
      g.profil.mockReset().mockRejectedValue(limit)
      const koniec = expect(polaczZmiany('k')).rejects.toMatchObject({ rodzaj: 'limit' })
      await vi.runAllTimersAsync()
      await koniec
      expect(g.profil).toHaveBeenCalledTimes(3)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('autozwrotka (E4)', () => {
  const nowy = (n: object = {}) => watekZ('t1', [{ od: STUDENT, kiedy: TERAZ - 60_000, ...n }])

  it('wysyła w wątku z nagłówkiem automatu i bez numeru w temacie; sprawa dostaje numer', async () => {
    wlacz({ autozwrotka: true }, { zwrotka: GOTOWA, stopka: 'OSOBISTA', stopkaHtml: '<p>OSOBISTA</p>' })
    g.watek.mockResolvedValue(nowy())
    g.watekDoOdpowiedzi.mockResolvedValue(nowy())
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'do-odpowiedzi', numer: 'SSUEW-2026-0007' })
    expect(dane.zarezerwujZwrotke).toHaveBeenCalledWith(STUDENT, TERAZ, 200)
    const [mime, watekId] = g.wyslij.mock.calls[0] as [string, string]
    expect(watekId).toBe('t1')
    // Osobista stopka właściciela jest do odpowiedzi pisanych ręcznie, nie do automatu.
    const czytelne = mime.split(/\r?\n\r?\n/).map((c) => Buffer.from(c, 'base64').toString('utf8')).join('\n')
    expect(czytelne).toContain('Uniwersytetu Ekonomicznego we Wrocławiu')
    expect(mime + czytelne).not.toContain('OSOBISTA')
    expect(mime).toContain('Auto-Submitted: auto-replied')
    expect(mime).toContain(`To: ${STUDENT}`)
    expect(mime.match(/^Subject: .*$/m)![0]).not.toMatch(/2026|SSUEW/)
  })

  it('nasza zwrotka nie jest odpowiedzią: sprawa dalej czeka, termin od wiadomości nadawcy', async () => {
    const w = watekZ('t1', [
      { od: STUDENT, kiedy: 100 },
      { od: NASZ, kiedy: 200, to: STUDENT, naglowki: [{ name: 'Auto-Submitted', value: 'auto-replied' }] },
    ])
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', zapisanaZ('t1')]]))
    g.watek.mockResolvedValue(w)
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(zapisane().sprawy[0]).toMatchObject({ status: 'do-odpowiedzi', oczekujeOd: 100, wiadomosci: 1, ostatnia: { kierunek: 'oni' } })
  })

  it('niezatwierdzona, świeżo wysłana do tego adresu albo po limicie - nic nie idzie, limit zgłasza alarm', async () => {
    g.watek.mockResolvedValue(nowy())
    wlacz({ autozwrotka: true })
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    wlacz({ autozwrotka: true }, { zwrotka: GOTOWA })
    dane.zarezerwujZwrotke.mockResolvedValueOnce('niedawno').mockResolvedValueOnce('limit')
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(dane.zapiszStan).not.toHaveBeenCalled()
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(dane.zapiszStan).toHaveBeenCalledWith({ limitZwrotek: TERAZ })
    expect(g.wyslij).not.toHaveBeenCalled()
  })

  it('import, znana sprawa i newsletter - bez zwrotki', async () => {
    wlacz({ autozwrotka: true }, { zwrotka: GOTOWA })
    g.watek.mockResolvedValue(nowy())
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: true })
    dane.czytajSprawy.mockResolvedValue(new Map([['t1', zapisanaZ('t1')]]))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    dane.czytajSprawy.mockResolvedValue(new Map())
    g.watek.mockResolvedValue(nowy({ od: 'a@firma.pl', naglowki: WYPIS }))
    await przetworzWatki(g as never, ['t1'], { teraz: TERAZ, import: false })
    expect(g.wyslij).not.toHaveBeenCalled()
  })
})

describe('czytajWatekDlaModelu', () => {
  it('archiwum zarządu 2022-23 nie trafia do modelu, także gdy nie da się odczytać etykiet', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    g.etykiety.mockResolvedValue({ labels: ETYKIETY })
    g.watekPelny.mockResolvedValue({ id: 't1', messages: [{ id: 'm', labelIds: ['Label_12'] }] })
    await expect(czytajWatekDlaModelu('t1')).rejects.toMatchObject({ rodzaj: 'chroniony' })
    g.watekPelny.mockResolvedValue({ id: 't1', messages: [{ id: 'm', labelIds: ['INBOX'] }] })
    expect((await czytajWatekDlaModelu('t1')).id).toBe('t1')
    g.etykiety.mockRejectedValue(new Error('labels'))
    await expect(czytajWatekDlaModelu('t1')).rejects.toBeInstanceOf(BladSkrzynki)
  })
})

describe('dopilnujSkrzynki', () => {
  beforeEach(() => {
    g.historia.mockResolvedValue({ history: [], historyId: '101' })
    dane.wszystkieSprawy.mockResolvedValue([])
  })
  it('dociąga maile, gdy powiadomienia z Gmaila zamilkły, a świeżej synchronizacji nie powtarza', async () => {
    dane.czytajStan.mockResolvedValue(stan({ wersjaDanych: 5, ostatniaSynchronizacja: TERAZ - 60_000 }))
    await dopilnujSkrzynki(TERAZ)
    expect(g.historia).not.toHaveBeenCalled()
    dane.czytajStan.mockResolvedValue(stan({ wersjaDanych: 5, ostatniaSynchronizacja: TERAZ - 20 * 60_000 }))
    await dopilnujSkrzynki(TERAZ)
    expect(g.historia).toHaveBeenCalledTimes(1)
  })
  it('kończy przeliczenie bez wchodzenia do panelu', async () => {
    dane.czytajStan.mockResolvedValue(stan({ wersjaDanych: 4, ostatniaSynchronizacja: TERAZ }))
    await dopilnujSkrzynki(TERAZ)
    expect(dane.zapiszStan).toHaveBeenCalledWith({ wersjaDanych: 5, przeliczenieOd: null })
  })
  it('rozłączona skrzynka zostaje w spokoju', async () => {
    dane.czytajStan.mockResolvedValue(stan({ polaczona: false }))
    await dopilnujSkrzynki(TERAZ)
    expect(dane.wezDzierzawe).not.toHaveBeenCalled()
  })
})
