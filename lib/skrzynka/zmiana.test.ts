import { DOMYSLNA_ZWROTKA } from '@/lib/skrzynka/domyslne'
import { describe, it, expect } from 'vitest'
import { sprawdzOrganizacje, sprawdzUstawienia, sprawdzZmiane } from '@/lib/skrzynka/zmiana'

const SKLAD = ['Jula', 'Kuba']

describe('sprawdzZmiane', () => {
  it('przepuszcza status, przypisanie ze Składu (albo nikogo) i pominięcie', () => {
    expect(sprawdzZmiane({ status: 'w-toku' }, SKLAD)).toEqual({ status: 'w-toku' })
    expect(sprawdzZmiane({ przypisana: 'Jula' }, SKLAD)).toEqual({ przypisana: 'Jula' })
    expect(sprawdzZmiane({ przypisana: null }, SKLAD)).toEqual({ przypisana: null })
    expect(sprawdzZmiane({ pomin: 'domena' }, SKLAD)).toEqual({ pomin: 'domena' })
  })

  it('odrzuca nieznany status, osobę spoza Składu, złe pominięcie i pustą zmianę', () => {
    expect(sprawdzZmiane({ status: 'archiwum' }, SKLAD)).toBeNull()
    expect(sprawdzZmiane({ przypisana: 'Obcy' }, SKLAD)).toBeNull()
    expect(sprawdzZmiane({ pomin: 'wszystko' }, SKLAD)).toBeNull()
    expect(sprawdzZmiane({}, SKLAD)).toBeNull()
    expect(sprawdzZmiane(null, SKLAD)).toBeNull()
  })
})

describe('sprawdzUstawienia', () => {
  it('stopka i listy: małymi literami, bez spacji i powtórzeń', () => {
    expect(sprawdzUstawienia({ stopka: 'Pozdrawiamy\nSamorząd', pomijaneAdresy: [' News@Sklep.pl', 'news@sklep.pl', ''], pomijaneDomeny: ['Reklama.pl'] })).toEqual({
      zmiana: { stopka: 'Pozdrawiamy\nSamorząd', pomijaneAdresy: ['news@sklep.pl'], pomijaneDomeny: ['reklama.pl'] },
    })
    expect(sprawdzUstawienia({ pomijaneDomeny: [] })).toEqual({ zmiana: { pomijaneDomeny: [] } })
  })

  it('odrzuca złe adresy i domeny, domeny prywatne i studentów, za długą stopkę, pustą zmianę', () => {
    expect(sprawdzUstawienia({ pomijaneAdresy: ['nie-adres'] })).toEqual({ blad: 'To nie wygląda na adres e-mail: nie-adres' })
    expect(sprawdzUstawienia({ pomijaneDomeny: ['http://x.pl'] })).toEqual({ blad: 'To nie wygląda na domenę: http://x.pl' })
    expect(sprawdzUstawienia({ pomijaneDomeny: ['Gmail.com'] })).toEqual({ blad: 'Domeny gmail.com nie można pominąć w całości - dodaj pojedyncze adresy.' })
    expect(sprawdzUstawienia({ pomijaneDomeny: ['student.ue.wroc.pl'] })).toMatchObject({ blad: expect.stringContaining('student.ue.wroc.pl') })
    expect(sprawdzUstawienia({ stopka: 'x'.repeat(1001) })).toEqual({ blad: 'Stopka może mieć najwyżej 1000 znaków.' })
    expect(sprawdzUstawienia({ pomijaneAdresy: 'a@b.pl' })).toEqual({ blad: 'Niepoprawna lista adresów' })
    expect(sprawdzUstawienia({})).toEqual({ blad: 'Brak zmian' })
    expect(sprawdzUstawienia(null)).toEqual({ blad: 'Niepoprawne ustawienia' })
  })
})

describe('sprawdzUstawienia - Skrzynka 4', () => {
  const K = { sklad: SKLAD, nasz: 'kontakt@samorzad.ue.wroc.pl' }
  it('autozwrotka: pusta treść, zły link, limit i kategoria spoza spraw odrzucone', () => {
    const z = (zwrotka: object) => sprawdzUstawienia({ zwrotka }, K)
    expect(z({ tresci: { student: { pl: '  ' } } })).toEqual({ blad: 'Treść autozwrotki nie może być pusta.' })
    expect(z({ linkRodo: 'javascript:alert(1)' })).toHaveProperty('blad')
    expect(z({ limitDzienny: 5000 })).toHaveProperty('blad')
    expect(z({ warianty: { newsletter: 'student' } })).toHaveProperty('blad')
    expect(z({ linkRodo: ' https://a.pl/rodo ', limitDzienny: 50 })).toEqual({ zmiana: { zwrotka: { linkRodo: 'https://a.pl/rodo', limitDzienny: 50 } } })
  })

  const osoba = (n: object = {}) => ({ imie: 'Jula', adresy: [' Jula@Samorzad.ue.wroc.pl '], obszary: ['Juwenalia'], kategorie: ['studenci'], ...n })

  it('przełączniki: częściowa zmiana; etykiety i szkice po zgodzie Google, autozwrotka po zatwierdzeniu treści', () => {
    expect(sprawdzUstawienia({ przelaczniki: { trybProbny: false } }, K)).toEqual({ zmiana: { przelaczniki: { trybProbny: false } } })
    expect(sprawdzUstawienia({ przelaczniki: { etykiety: true } }, K)).toEqual({ blad: expect.stringContaining('pozwól D.E.C.K.') })
    expect(sprawdzUstawienia({ przelaczniki: { autozwrotka: true } }, K)).toEqual({ blad: expect.stringContaining('zatwierdź treść') })
    expect(sprawdzUstawienia({ przelaczniki: { szkice: true } }, K)).toEqual({ blad: expect.stringContaining('pozwól D.E.C.K.') })
    const gotowa = { ...DOMYSLNA_ZWROTKA, zatwierdzona: true, linkRodo: 'https://a.pl/rodo' }
    const wszystkie = { etykiety: true, szkice: true, autozwrotka: true }
    expect(sprawdzUstawienia({ przelaczniki: wszystkie }, { ...K, zgodaZmian: true, zwrotka: gotowa })).toEqual({ zmiana: { przelaczniki: wszystkie } })
    expect(sprawdzUstawienia({ przelaczniki: { etykiety: false } }, K)).toEqual({ zmiana: { przelaczniki: { etykiety: false } } })
    expect(sprawdzUstawienia({ przelaczniki: { trybProbny: 'nie' } }, K)).toEqual({ blad: 'Niepoprawne przełączniki' })
    expect(sprawdzUstawienia({ przelaczniki: { turbo: true } }, K)).toEqual({ blad: 'Niepoprawne przełączniki' })
  })

  it('zespół: poprawny zapis z adresami małymi literami', () => {
    expect(sprawdzUstawienia({ zespol: [osoba()] }, K)).toEqual({
      zmiana: { zespol: [{ imie: 'Jula', adresy: ['jula@samorzad.ue.wroc.pl'], obszary: ['Juwenalia'], kategorie: ['studenci'] }] },
    })
  })

  it('zespół: imię spoza Składu, adres spoza domeny, kontakt@, adres u dwóch osób, zła kategoria', () => {
    expect(sprawdzUstawienia({ zespol: [osoba({ imie: 'Ola' })] }, K)).toEqual({ blad: 'Osoby Ola nie ma w Składzie zarządu.' })
    expect(sprawdzUstawienia({ zespol: [osoba({ adresy: ['jula@gmail.com'] })] }, K)).toEqual({
      blad: 'Adres jula@gmail.com nie jest w domenie samorzad.ue.wroc.pl.',
    })
    expect(sprawdzUstawienia({ zespol: [osoba({ adresy: ['kontakt@samorzad.ue.wroc.pl'] })] }, K)).toEqual({
      blad: 'Adresu kontakt@ nie przypisuj osobie - to skrzynka całego samorządu.',
    })
    expect(sprawdzUstawienia({ zespol: [osoba(), osoba({ imie: 'Kuba' })] }, K)).toEqual({
      blad: 'Adres jula@samorzad.ue.wroc.pl jest już przypisany do Jula.',
    })
    expect(sprawdzUstawienia({ zespol: [osoba({ kategorie: ['systemy-ci'] })] }, K)).toEqual({ blad: 'Niepoprawny Zespół' })
    expect(sprawdzUstawienia({ zespol: [osoba({ adresy: [] })] }, K)).toEqual({ blad: 'Osoba Jula potrzebuje co najmniej jednego adresu.' })
  })

  it('klasyfikacja: listy bez pustych pozycji, próg 2-50, etykiety po kategorii', () => {
    expect(sprawdzUstawienia({ klasyfikacja: { slowaOferty: ['oferta', ' ', 'Oferta handlowa '], progAdresatow: 6 } }, K)).toEqual({
      zmiana: { klasyfikacja: { slowaOferty: ['oferta', 'Oferta handlowa'], progAdresatow: 6 } },
    })
    expect(sprawdzUstawienia({ klasyfikacja: { progAdresatow: 1 } }, K)).toEqual({ blad: 'Próg adresatów musi być liczbą od 2 do 50.' })
    expect(sprawdzUstawienia({ klasyfikacja: { etykiety: { studenci: 'CRM/4 Studenci' } } }, K)).toEqual({
      zmiana: { klasyfikacja: { etykiety: { studenci: 'CRM/4 Studenci' } } },
    })
    expect(sprawdzUstawienia({ klasyfikacja: { etykiety: { zla: 'x' } } }, K)).toEqual({ blad: 'Niepoprawne reguły kategorii' })
    expect(sprawdzUstawienia({ klasyfikacja: { nadawcy: { 'systemy-ci': ['Notifications@GitHub.com'] } } }, K)).toEqual({
      zmiana: { klasyfikacja: { nadawcy: { 'systemy-ci': ['notifications@github.com'] } } },
    })
  })
})

describe('sprawdzZmiane - kategoria', () => {
  it('kategoria z listy przechodzi, nieznana nie', () => {
    expect(sprawdzZmiane({ kategoria: 'promocja' }, SKLAD)).toEqual({ kategoria: 'promocja' })
    expect(sprawdzZmiane({ kategoria: 'zla' }, SKLAD)).toBeNull()
  })
})

describe('sprawdzUstawienia - stopka HTML', () => {
  it('czyszczona ze skryptów i zdarzeń; pusta usuwa stopkę; limit długości', () => {
    expect(sprawdzUstawienia({ stopkaHtml: '<p onclick="x()">Mikołaj</p><script>alert(1)</script><img src="https://a.pl/l.png">' }))
      .toEqual({ zmiana: { stopkaHtml: '<p>Mikołaj</p><img src="https://a.pl/l.png">' } })
    expect(sprawdzUstawienia({ stopkaHtml: '   ' })).toEqual({ zmiana: { stopkaHtml: '' } })
    expect(sprawdzUstawienia({ stopkaHtml: 'x'.repeat(100_001) })).toEqual({ blad: 'Stopka HTML może mieć najwyżej 100000 znaków.' })
    expect(sprawdzUstawienia({ stopkaHtml: 5 })).toEqual({ blad: 'Stopka HTML może mieć najwyżej 100000 znaków.' })
  })
})

describe('sprawdzOrganizacje', () => {
  it('nazwa bez spacji na brzegach i typ z listy', () => {
    expect(sprawdzOrganizacje({ domena: 'firma.pl', nazwa: '  Firma S.A. ', typ: 'sponsor' })).toEqual({ domena: 'firma.pl', zmiana: { nazwa: 'Firma S.A.', typ: 'sponsor' } })
  })

  it('odrzuca pustą nazwę, nieznany typ, brak domeny i pustą zmianę', () => {
    expect(sprawdzOrganizacje({ domena: 'firma.pl', nazwa: '   ' })).toBeNull()
    expect(sprawdzOrganizacje({ domena: 'firma.pl', typ: 'wrog' })).toBeNull()
    expect(sprawdzOrganizacje({ nazwa: 'X' })).toBeNull()
    expect(sprawdzOrganizacje({ domena: 'firma.pl' })).toBeNull()
  })
})
