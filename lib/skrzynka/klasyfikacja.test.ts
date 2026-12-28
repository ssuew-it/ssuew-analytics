import { describe, it, expect } from 'vitest'
import { bezOgonkow, kategorieZEtykiet, klasyfikuj, zgodnosc } from './klasyfikacja'
import { DOMYSLNA_KLASYFIKACJA, PUSTE_POLA_SPRAWY } from './domyslne'
import type { Adres, Kategoria, Sprawa, WatekZGmaila, WiadomoscMeta } from './typy'

const NASZ = 'kontakt@samorzad.ue.wroc.pl'
const k = { nasz: NASZ, listy: DOMYSLNA_KLASYFIKACJA }
const a = (email: string, imie = ''): Adres => ({ email, imie })

function wiad(od: string, n: Partial<WiadomoscMeta> = {}): WiadomoscMeta {
  const doTo = n.doTo ?? [a(NASZ)]
  const dw = n.dw ?? []
  return {
    id: 'm', kiedy: 1, od: a(od), do: [...doTo, ...dw], doTo, dw, odpowiedzDo: null, nadawcaDelegat: null, listaId: false,
    listaWypisu: false, bezAutoodpowiedzi: false, temat: 'Pytanie', etykiety: ['INBOX'], masowa: false, fragment: '', ...n,
  }
}
const watek = (...wiadomosci: WiadomoscMeta[]): WatekZGmaila => ({ id: 't1', wiadomosci: wiadomosci.map((m, i) => ({ ...m, id: `m${i}`, kiedy: i + 1 })) })
const kat = (w: WatekZGmaila) => {
  const x = klasyfikuj(w, k)
  return [x.kategoria, x.regula]
}

describe('klasyfikuj', () => {
  it('formularz od kontakt@ do kontakt@ z Reply-To - studenci', () => {
    const x = klasyfikuj(watek(wiad(NASZ, { temat: '[Formularz kontaktowy] Legitymacja', odpowiedzDo: a('202015@student.ue.wroc.pl') })), k)
    expect(x).toEqual({ kategoria: 'studenci', regula: '2-formularz', priorytet: null, formularzBezAdresu: false })
  })

  it('formularz bez Reply-To - formularzBezAdresu', () => {
    expect(klasyfikuj(watek(wiad(NASZ, { temat: '[Kaizen] Nowa karteczka' })), k).formularzBezAdresu).toBe(true)
  })

  it('wątek wewnętrzny - wewnetrzna', () => {
    expect(kat(watek(wiad('anna@samorzad.ue.wroc.pl')))).toEqual(['wewnetrzna', '1-wewnetrzna'])
  })

  it('alias zespołu odpowiada studentowi, który pisał pierwszy - studenci', () => {
    const w = watek(wiad('202015@student.ue.wroc.pl'), wiad('dniadaptacyjne@samorzad.ue.wroc.pl', { doTo: [a('202015@student.ue.wroc.pl')] }))
    expect(kat(w)).toEqual(['studenci', '6-studenci'])
  })

  it('mailer-daemon - blad-doreczenia', () => {
    expect(kat(watek(wiad('mailer-daemon@googlemail.com')))).toEqual(['blad-doreczenia', '3-zwrot'])
  })

  it('systemy według nadawców i słów kodów', () => {
    expect(kat(watek(wiad('notifications@github.com')))).toEqual(['systemy-ci', '4-systemy'])
    expect(kat(watek(wiad('no-reply@vercel.com')))).toEqual(['systemy-kody', '4-systemy'])
    expect(kat(watek(wiad('konto@sklep.pl', { temat: 'Twój kod weryfikacyjny' })))).toEqual(['systemy-kody', '4-systemy'])
    expect(kat(watek(wiad('sc-noreply@google.com')))).toEqual(['systemy-google', '4-systemy'])
  })

  it('człowiek z google.com nie jest systemem Google', () => {
    expect(klasyfikuj(watek(wiad('jan@google.com')), k).kategoria).not.toBe('systemy-google')
  })

  it('List-Unsubscribe albo kategoria Promocje - newsletter', () => {
    expect(kat(watek(wiad('news@sklep.pl', { masowa: true, listaWypisu: true })))).toEqual(['newsletter', '5-newsletter'])
    expect(kat(watek(wiad('news@sklep.pl', { masowa: true, listaId: true })))).toEqual(['newsletter', '5-newsletter'])
    expect(kat(watek(wiad('news@sklep.pl', { etykiety: ['INBOX', 'CATEGORY_PROMOTIONS'] })))).toEqual(['newsletter', '5-newsletter'])
  })

  it('autoodpowiedź albo Precedence: bulk bez List-Unsubscribe i List-Id - nie newsletter (E3 zdjęłoby jej INBOX)', () => {
    // `masowa` obejmuje też Auto-Submitted i Precedence - reguła 5 (spec §8.2) ich nie wymienia.
    expect(kat(watek(wiad('jan@firma.pl', { masowa: true })))).toEqual(['nieokreslona', '10-reszta'])
  })

  it('pracownik uczelni z List-Unsubscribe (uczelniany newsletter) - uczelnia, nie newsletter', () => {
    expect(kat(watek(wiad('dziekanat@ue.wroc.pl', { masowa: true, listaId: true })))).toEqual(['uczelnia', '7-uczelnia'])
  })

  it('numer albumu w domenie studenckiej - studenci', () => {
    expect(kat(watek(wiad('202015@student.ue.wroc.pl')))).toEqual(['studenci', '6-studenci'])
  })

  it('pracownik uczelni: priorytet wysoki tylko z kontakt@ w To', () => {
    expect(klasyfikuj(watek(wiad('sala@ue.wroc.pl')), k).priorytet).toBe('wysoki')
    expect(klasyfikuj(watek(wiad('sala@ue.wroc.pl', { doTo: [a('rektor@ue.wroc.pl')], dw: [a(NASZ)] })), k).priorytet).toBeNull()
  })

  it('słowa prośby o promocję bez polskich znaków - promocja', () => {
    expect(kat(watek(wiad('kolo@gmail.com', { temat: 'Prosba o udostepnienie ankiety' })))).toEqual(['promocja', '8-promocja'])
  })

  it('oferta po słowach albo po wielu adresatach z innych domen', () => {
    expect(kat(watek(wiad('firma@biz.pl', { temat: 'Propozycja współpracy' })))).toEqual(['oferta', '9-oferta'])
    const wielu = ['a@su1.pl', 'b@su2.pl', 'c@su3.pl', 'd@su4.pl', 'e@su5.pl', 'f@su6.pl'].map((e) => a(e))
    expect(kat(watek(wiad('firma@biz.pl', { temat: 'Nowość', dw: wielu })))).toEqual(['oferta', '9-oferta'])
    expect(kat(watek(wiad('firma@biz.pl', { temat: 'Nowość', dw: wielu.slice(0, 4) })))).toEqual(['nieokreslona', '10-reszta'])
  })

  it('reklama wysłana jak zwykły mail - oferta, a prośba koła o udostępnienie webinaru dalej promocja', () => {
    expect(kat(watek(wiad('biuro@firma.pl', { temat: 'Zaproszenie na webinar' })))).toEqual(['oferta', '9-reklama'])
    expect(kat(watek(wiad('john@seo.com', { temat: 'Rank #1', fragment: 'I found your website and' })))).toEqual(['oferta', '9-reklama'])
    expect(kat(watek(wiad('kolo@gmail.com', { temat: 'Prośba o udostępnienie webinaru' })))).toEqual(['promocja', '8-promocja'])
    expect(kat(watek(wiad('202015@student.ue.wroc.pl', { temat: 'Pytanie o webinar' })))).toEqual(['studenci', '6-studenci'])
  })

  it('reszta - nieokreslona', () => {
    expect(kat(watek(wiad('jan@gmail.com', { temat: 'Pytanie o salę' })))).toEqual(['nieokreslona', '10-reszta'])
  })

  it('mail w UDW klasyfikujemy jak każdy inny', () => {
    expect(kat(watek(wiad('jan@gmail.com', { temat: 'Oferta', doTo: [a('ktos@x.pl')] })))).toEqual(['oferta', '9-oferta'])
  })

  it('same nasze wiadomości - wewnetrzna', () => {
    expect(kat(watek(wiad(NASZ, { temat: 'Zaproszenie', doTo: [a('anna@firma.pl')] })))).toEqual(['wewnetrzna', '1-wewnetrzna'])
  })
})

describe('bezOgonkow', () => {
  it('małe litery bez polskich znaków', () => {
    expect(bezOgonkow('Prośba o Udostępnienie ŁÓDŹ')).toBe('prosba o udostepnienie lodz')
  })
})

describe('kategorieZEtykiet', () => {
  const nazwy = new Map([['Label_5', 'CRM/4 Studenci i formularz'], ['Label_2', 'CRM/1 Uczelnia i władze']])

  it('ID etykiet na kategorie po nazwie; nieznane ID pomijane', () => {
    expect(kategorieZEtykiet(['INBOX', 'Label_5'], nazwy, DOMYSLNA_KLASYFIKACJA.etykiety)).toEqual(['studenci'])
    expect(kategorieZEtykiet(['Label_99'], nazwy, DOMYSLNA_KLASYFIKACJA.etykiety)).toEqual([])
  })
})

describe('zgodnosc', () => {
  const s = (id: string, kategoria: Kategoria, kategorieWGmailu: Kategoria[]): Sprawa => ({
    ...PUSTE_POLA_SPRAWY, id, temat: `T${id}`, status: 'do-odpowiedzi', oczekujeOd: 1, nowa: false, kontakt: null, organizacja: null,
    ostatnia: { kiedy: 1, kierunek: 'oni', fragment: '' }, wiadomosci: 1, przypisana: null, kategoriaGmail: null, zmieniono: 1,
    kategoria, kategorieWGmailu,
  })

  it('zgodna, gdy którakolwiek etykieta pasuje; bez etykiet poza porównaniem', () => {
    expect(zgodnosc([s('1', 'studenci', ['studenci', 'uczelnia']), s('2', 'oferta', ['promocja']), s('3', 'studenci', [])])).toEqual({
      zgodne: 1, razem: 2, rozbieznosci: [{ id: '2', temat: 'T2', system: 'oferta', gmail: ['promocja'] }],
    })
  })
})
