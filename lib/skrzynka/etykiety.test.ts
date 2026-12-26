import { describe, it, expect } from 'vitest'
import { DOMYSLNA_KLASYFIKACJA } from '@/lib/skrzynka/domyslne'
import {
  czyChroniony, czyPusty, czyZalega, decyzjaCzlowieka, doPominieciaZReguly, odczytajEtykiety, opisPlanu, planEtykiet, stanPoPlanie, type OdczytEtykiet,
} from '@/lib/skrzynka/etykiety'
import type { Sprawa, WatekZGmaila } from '@/lib/skrzynka/typy'

const E = DOMYSLNA_KLASYFIKACJA.etykiety
const STUDENCI = 'CRM/4 Studenci i formularz'
const odczyt = (n: Partial<OdczytEtykiet> = {}): OdczytEtykiet => ({ stany: [], kategorie: [], inbox: true, chroniony: false, stanyNaOstatniej: [], ...n })
type S = Pick<Sprawa, 'status' | 'kategoria' | 'kategoriaReczna' | 'gmail'>
const sprawa = (n: Partial<S> = {}): S => ({ status: 'do-odpowiedzi', kategoria: 'studenci', kategoriaReczna: false, gmail: null, ...n })
const znane = (status: Sprawa['status'], stany: OdczytEtykiet['stany'], kategorie: OdczytEtykiet['kategorie'] = ['studenci']) => ({ status, stany, kategorie })

describe('planEtykiet', () => {
  const plan = (s: Partial<S>, o: Partial<OdczytEtykiet>, nowaWiadomosc = false) => opisPlanu(planEtykiet(sprawa(s), odczyt(o), E, { nowaWiadomosc }))

  it('mapowanie statusów z projektu', () => {
    expect(plan({}, {})).toBe(`dodaj „DO ODPOWIEDZI”, dodaj „${STUDENCI}”`)
    expect(plan({ status: 'w-toku' }, { kategorie: ['studenci'] })).toBe('dodaj „DO ODPOWIEDZI”')
    expect(plan({ status: 'czeka-na-nich' }, { stany: ['do-odpowiedzi'], kategorie: ['studenci'] })).toBe('dodaj „CZEKAMY”, zdejmij „DO ODPOWIEDZI”, zdejmij INBOX')
    expect(plan({ status: 'zalatwiona' }, { stany: ['do-odpowiedzi'], kategorie: ['studenci'] })).toBe('dodaj „ZROBIONE”, zdejmij „DO ODPOWIEDZI”, zdejmij INBOX')
    expect(plan({ status: 'pominieta', kategoria: 'newsletter' }, {})).toBe('dodaj „Newslettery”, zdejmij INBOX')
    expect(plan({ status: 'do-przejrzenia', kategoria: 'nieokreslona' }, {})).toBe('')
  })

  it('ponowne otwarcie wraca do Odebranych', () => {
    expect(plan({ gmail: znane('zalatwiona', ['zrobione']) }, { stany: ['zrobione'], kategorie: ['studenci'], inbox: false }))
      .toBe('dodaj „DO ODPOWIEDZI”, zdejmij „ZROBIONE”, przywróć do Odebranych')
  })

  it('ręcznej archiwizacji i przywrócenia do Odebranych nie cofa', () => {
    expect(plan({ gmail: znane('do-odpowiedzi', ['do-odpowiedzi']) }, { stany: ['do-odpowiedzi'], kategorie: ['studenci'], inbox: false })).toBe('')
    const zrobione = { status: 'zalatwiona' as const, gmail: znane('zalatwiona', ['zrobione']) }
    expect(plan(zrobione, { stany: ['zrobione'], kategorie: ['studenci'], inbox: true })).toBe('')
    expect(plan(zrobione, { stany: ['zrobione'], kategorie: ['studenci'], inbox: true }, true)).toBe('zdejmij INBOX')
  })

  it('stare archiwum bez etykiet i wątki chronione zostają nietknięte', () => {
    expect(plan({ status: 'zalatwiona' }, { inbox: false })).toBe('')
    expect(plan({}, { chroniony: true })).toBe('')
  })

  it('cudzą etykietę kategorii zdejmuje tylko po decyzji człowieka', () => {
    const o = { stany: ['do-odpowiedzi' as const], kategorie: ['oferta' as const] }
    expect(plan({}, o)).toBe(`dodaj „${STUDENCI}”`)
    expect(plan({ kategoriaReczna: true }, o)).toBe(`dodaj „${STUDENCI}”, zdejmij „CRM/3 Oferty handlowe i współpraca”`)
  })

  it('po wykonaniu planu następny jest pusty i nie ma w nim zmiany człowieka - brak echa', () => {
    for (const status of ['do-odpowiedzi', 'w-toku', 'czeka-na-nich', 'zalatwiona', 'pominieta', 'do-przejrzenia'] as const) {
      const s = sprawa({ status, kategoriaReczna: true })
      const o = odczyt({ stany: ['do-odpowiedzi'], kategorie: ['oferta'] })
      const gmail = stanPoPlanie(s, o, planEtykiet(s, o, E), E)
      const inbox = status === 'do-odpowiedzi' || status === 'w-toku' || status === 'do-przejrzenia'
      const po = odczyt({ stany: gmail.stany, kategorie: gmail.kategorie, inbox, stanyNaOstatniej: gmail.stany })
      expect(czyPusty(planEtykiet({ ...s, gmail }, po, E))).toBe(true)
      expect(decyzjaCzlowieka({ ...s, gmail }, po)).toEqual({ status: null, kategoria: null, poOstatniej: false })
    }
  })
})

describe('decyzjaCzlowieka', () => {
  const otwarta = sprawa({ gmail: znane('do-odpowiedzi', ['do-odpowiedzi']) })

  it('ZROBIONE dodane w Gmailu zamyka sprawę, także gdy DO ODPOWIEDZI zostało', () => {
    expect(decyzjaCzlowieka(otwarta, odczyt({ stany: ['do-odpowiedzi', 'zrobione'], stanyNaOstatniej: ['do-odpowiedzi', 'zrobione'], kategorie: ['studenci'] })))
      .toEqual({ status: 'zalatwiona', kategoria: null, poOstatniej: true })
  })

  it('zdjęte DO ODPOWIEDZI zamyka, zdjęte ZROBIONE otwiera', () => {
    expect(decyzjaCzlowieka(otwarta, odczyt({ kategorie: ['studenci'] })).status).toBe('zalatwiona')
    expect(decyzjaCzlowieka(sprawa({ status: 'zalatwiona', gmail: znane('zalatwiona', ['zrobione']) }), odczyt()).status).toBe('do-odpowiedzi')
  })

  it('panel zmienił status, a Gmail jeszcze nie - to nie jest zmiana człowieka', () => {
    const s = sprawa({ status: 'zalatwiona', gmail: znane('do-odpowiedzi', ['do-odpowiedzi']) })
    expect(decyzjaCzlowieka(s, odczyt({ stany: ['do-odpowiedzi'], kategorie: ['studenci'] })).status).toBeNull()
  })

  it('nowa etykieta kategorii w Gmailu wygrywa', () => {
    expect(decyzjaCzlowieka(otwarta, odczyt({ stany: ['do-odpowiedzi'], kategorie: ['studenci', 'oferta'] })).kategoria).toBe('oferta')
  })

  it('pierwsze spotkanie: panel wygrywa ze starą etykietą, poza ZROBIONE na ostatniej wiadomości', () => {
    const czeka = sprawa({ status: 'czeka-na-nich' })
    expect(decyzjaCzlowieka(czeka, odczyt({ stany: ['do-odpowiedzi'], stanyNaOstatniej: ['do-odpowiedzi'] })).status).toBeNull()
    expect(decyzjaCzlowieka(sprawa(), odczyt({ stany: ['zrobione'] })).status).toBeNull()
    expect(decyzjaCzlowieka(sprawa(), odczyt({ stany: ['zrobione'], stanyNaOstatniej: ['zrobione'] })).status).toBe('zalatwiona')
    expect(decyzjaCzlowieka(sprawa(), odczyt({ kategorie: ['oferta'] })).kategoria).toBe('oferta')
    expect(decyzjaCzlowieka(sprawa({ kategoriaReczna: true }), odczyt({ kategorie: ['oferta'] })).kategoria).toBeNull()
  })
})

describe('pozostałe', () => {
  it('uczelnia nigdy nie jest chowana, zwrotów i poczty wewnętrznej reguła nie rusza', () => {
    expect(doPominieciaZReguly('newsletter', 'news@sklep.pl')).toBe(true)
    expect(doPominieciaZReguly('newsletter', 'dziekanat@ue.wroc.pl')).toBe(false)
    expect(doPominieciaZReguly('blad-doreczenia', 'mailer-daemon@google.com')).toBe(false)
    expect(doPominieciaZReguly('wewnetrzna', null)).toBe(false)
  })

  it('odczyt po nazwach; etykieta stanu tylko na starszej wiadomości nie liczy się jako późniejsza', () => {
    const nazwy = new Map([['L1', 'ZROBIONE'], ['L2', STUDENCI], ['L3', 'Archiwum/Zarząd 2022-23']])
    const w = { id: 't', wiadomosci: [{ etykiety: ['L1', 'L2'] }, { etykiety: ['INBOX'] }] } as WatekZGmaila
    expect(odczytajEtykiety(w, nazwy, E)).toEqual({ stany: ['zrobione'], kategorie: ['studenci'], inbox: true, chroniony: false, stanyNaOstatniej: [] })
    expect(czyChroniony(['L3'], nazwy)).toBe(true)
  })

  it('zaległa jest sprawa, której zmiany z panelu Gmail nie pokazuje', () => {
    const s = (n: Partial<S>) => sprawa(n) as Sprawa
    expect(czyZalega(s({ status: 'zalatwiona', gmail: znane('do-odpowiedzi', ['do-odpowiedzi']) }), E)).toBe(true)
    expect(czyZalega(s({ status: 'w-toku', gmail: znane('do-odpowiedzi', ['do-odpowiedzi']) }), E)).toBe(false)
    expect(czyZalega(s({ status: 'zalatwiona' }), E)).toBe(false)
  })
})
