import { describe, it, expect } from 'vitest'
import { DOMYSLNA_ZWROTKA } from '@/lib/skrzynka/domyslne'
import { podpowiedzDW } from '@/lib/skrzynka/szkice'
import type { Kategoria, Status, WiadomoscMeta } from '@/lib/skrzynka/typy'
import { czyGotowa, jezykWiadomosci, ocenZwrotke, STOPKA_SAMORZADU, trescZwrotki } from '@/lib/skrzynka/zwrotka'

const NASZ = 'kontakt@samorzad.ue.wroc.pl'
const TERAZ = Date.UTC(2026, 11, 26, 10)
const adres = (email: string) => ({ email, imie: '' })
const wiadomosc = (n: Partial<WiadomoscMeta> = {}): WiadomoscMeta => ({
  id: 'm', kiedy: TERAZ - 60_000, od: adres('ola@student.ue.wroc.pl'), do: [adres(NASZ)], doTo: [adres(NASZ)], dw: [], odpowiedzDo: null, nadawcaDelegat: null,
  listaId: false, listaWypisu: false, bezAutoodpowiedzi: false, temat: 'Legitymacja', etykiety: [], masowa: false, fragment: 'Dzień dobry, mam pytanie', ...n,
})
const ocen = (n: Partial<WiadomoscMeta> = {}, s: { status?: Status; kategoria?: Kategoria } = {}, dalsze: WiadomoscMeta[] = []) =>
  ocenZwrotke({ id: 't', wiadomosci: [wiadomosc(n), ...dalsze] }, { status: 'do-odpowiedzi', kategoria: 'studenci', ...s }, DOMYSLNA_ZWROTKA, {
    nasz: NASZ, prefiksy: ['[Formularz kontaktowy]'], teraz: TERAZ,
  })
const powod = (...a: Parameters<typeof ocen>) => {
  const o = ocen(...a)
  return o.wyslij ? null : o.powod
}

describe('ocenZwrotke', () => {
  it('każdy rodzaj nadawcy dostaje swoją treść, oferta żadnej', () => {
    expect(ocen()).toEqual({ wyslij: true, do: 'ola@student.ue.wroc.pl', jezyk: 'pl', wariant: 'student' })
    expect(ocen({ od: adres('rektorat@ue.wroc.pl') }, { kategoria: 'uczelnia' })).toMatchObject({ wariant: 'uczelnia' })
    expect(ocen({ temat: 'Prośba o udostępnienie ankiety' }, { kategoria: 'promocja' })).toMatchObject({ wariant: 'promocja' })
    expect(ocen({ temat: 'Zaproszenie na galę' }, { kategoria: 'promocja' })).toMatchObject({ wariant: 'ogolna' })
    expect(ocen({ od: adres('ola@gmail.com') }, { kategoria: 'nieokreslona' })).toMatchObject({ wariant: 'ogolna' })
    expect(powod({}, { kategoria: 'oferta' })).toBe('kategoria bez zwrotki')
  })

  it('formularz: do nadawcy z Reply-To; bez adresu nic, także gdy strona oznacza mail jako automatyczny', () => {
    const f = { od: adres(NASZ), temat: '[Formularz kontaktowy] Pytanie', masowa: true, automat: true }
    expect(ocen({ ...f, odpowiedzDo: adres('jan@gmail.com') })).toMatchObject({ wyslij: true, do: 'jan@gmail.com' })
    expect(powod(f)).toBe('formularz bez adresu')
    expect(powod({ ...f, odpowiedzDo: adres(NASZ) })).toBe('adres samorządu')
  })

  it.each([
    ['automat', { od: adres('no-reply@firma.pl') }],
    ['automat', { od: adres('mailer-daemon@google.com') }],
    ['automat', { od: adres('konto-noreply@google.com') }],
    ['automat', { odpowiedzDo: adres('noreply@firma.pl') }],
    ['adres samorządu', { odpowiedzDo: adres(NASZ) }],
    ['poczta masowa albo prośba o brak zwrotek', { masowa: true }],
    ['poczta masowa albo prośba o brak zwrotek', { listaId: true }],
    ['poczta masowa albo prośba o brak zwrotek', { listaWypisu: true }],
    ['poczta masowa albo prośba o brak zwrotek', { automat: true }],
    ['poczta masowa albo prośba o brak zwrotek', { bezAutoodpowiedzi: true }],
    ['kontakt@ tylko w DW albo UDW', { doTo: [adres('inny@uczelnia.pl')] }],
    ['kontakt@ tylko w DW albo UDW', { doTo: [adres('rektor@ue.wroc.pl')], dw: [adres(NASZ)] }],
    ['wiadomość do wielu osób', { dw: ['a', 'b', 'c', 'd', 'e'].map((x) => adres(`${x}@ue.wroc.pl`)) }],
    ['wiadomość starsza niż dobę', { kiedy: TERAZ - 25 * 3_600_000 }],
  ])('nie wysyła: %s', (p, n) => expect(powod(n)).toBe(p))

  it('nie wysyła, gdy już odpisaliśmy albo sprawa nie czeka', () => {
    expect(powod({}, {}, [wiadomosc({ od: adres(NASZ), kiedy: TERAZ })])).toBe('w wątku jest już nasza wiadomość')
    expect(powod({}, { status: 'do-przejrzenia' })).toBe('sprawa nie czeka na odpowiedź')
  })
})

describe('treść', () => {
  it('język: polski, angielski, przy niepewności oba', () => {
    expect(jezykWiadomosci('Prosba o informacje, pozdrawiam')).toBe('pl')
    expect(jezykWiadomosci('Dear Student Union, I would like to ask about the exchange')).toBe('en')
    expect(jezykWiadomosci('Hola, tengo una pregunta')).toBe('oba')
  })

  it('numer tylko w drobnym dopisku pod stopką, nigdy w treści', () => {
    const u = { ...DOMYSLNA_ZWROTKA, linkRodo: 'https://samorzad.ue.wroc.pl/rodo' }
    const { tekst, html } = trescZwrotki(u, { wariant: 'student', jezyk: 'oba', numer: 'SSUEW-2026-0142' })
    expect(tekst).toContain('Dzień dobry')
    expect(tekst).toContain('Hello')
    expect(tekst.indexOf('ref. 2026-0142')).toBeGreaterThan(tekst.indexOf('kontakt@samorzad.ue.wroc.pl'))
    expect(tekst).not.toContain('SSUEW-2026')
    expect(html).toContain('color:#8a949e')
    expect(html).toContain('https://samorzad.ue.wroc.pl/rodo')
  })

  it('akapity i pogrubienie w HTML, w wersji tekstowej bez gwiazdek; znaczniki z treści nie działają', () => {
    const u = { ...DOMYSLNA_ZWROTKA, tresci: { ...DOMYSLNA_ZWROTKA.tresci, ogolna: { pl: 'Raz **ważne**\n\nDwa <img src=x>', en: 'x' } } }
    const { tekst, html } = trescZwrotki({ ...u, linkRodo: '' }, { wariant: 'ogolna', jezyk: 'pl', numer: null })
    expect(html).toContain('Raz <strong>ważne</strong></p><p')
    expect(html).toContain('&lt;img')
    expect(tekst).toBe(`Raz ważne\n\nDwa <img src=x>\n\n${STOPKA_SAMORZADU}`)
  })

  it('podpisuje Samorząd, nie osoba: logo, kontakt@ i strona', () => {
    const { tekst, html } = trescZwrotki(DOMYSLNA_ZWROTKA, { wariant: 'ogolna', jezyk: 'pl', numer: null })
    expect(tekst).toContain('Samorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu\nkontakt@samorzad.ue.wroc.pl')
    expect(html).toContain('src="https://samorzad.ue.wroc.pl/sig/logo-h.png"')
    expect(html).toContain('mailto:kontakt@samorzad.ue.wroc.pl')
    expect(tekst + html).not.toMatch(/tel[.:]/i)
  })

  it('uczelnia: ton oficjalny w obu językach', () => {
    const { tekst } = trescZwrotki(DOMYSLNA_ZWROTKA, { wariant: 'uczelnia', jezyk: 'oba', numer: null })
    expect(tekst).toContain('Szanowni Państwo')
    expect(tekst).toContain('Z wyrazami szacunku')
    expect(tekst).toContain('Yours faithfully')
  })

  it('gotowa dopiero zatwierdzona i z linkiem', () => {
    expect(czyGotowa(DOMYSLNA_ZWROTKA)).toBe(false)
    expect(czyGotowa({ ...DOMYSLNA_ZWROTKA, zatwierdzona: true, linkRodo: '' })).toBe(false)
    expect(czyGotowa({ ...DOMYSLNA_ZWROTKA, zatwierdzona: true, linkRodo: 'https://a.pl/rodo' })).toBe(true)
  })
})

describe('podpowiedzDW', () => {
  const osoba = (imie: string, obszary: string[], kategorie: Kategoria[] = []) => ({ imie, adresy: [`${imie.toLowerCase()}@samorzad.ue.wroc.pl`], obszary, kategorie })
  const Z = [osoba('Anna', ['Dni Adaptacyjne']), osoba('Bartek', ['Dydaktyka'], ['studenci']), osoba('Celina', ['Juwenalia'], ['promocja'])]
  const dw = (temat: string, kategoria: Kategoria, przypisana: string | null = null) => podpowiedzDW({ temat, kategoria, przypisana }, Z)?.imie ?? null

  it('przypisana, potem obszar z tematu, potem kategoria; niejednoznaczne - nikt', () => {
    expect(dw('Dni adaptacyjne', 'studenci', 'Celina')).toBe('Celina')
    expect(dw('Obecność na DNIACH, dni adaptacyjne', 'studenci')).toBe('Anna')
    expect(dw('Pytanie', 'studenci')).toBe('Bartek')
    expect(dw('Dydaktyka i Juwenalia', 'oferta')).toBeNull()
  })
})
