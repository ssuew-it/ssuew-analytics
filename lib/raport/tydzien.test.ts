import { describe, expect, it } from 'vitest'
import type { Etap, Zadanie } from '@/lib/orbita/typy'
import type { Wydarzenie } from '@/lib/planer/typy'
import type { WynikStrony } from '@/lib/strony/model'
import { raportTygodnia, type ZrodlaRaportu } from './tydzien'

const DZIS = { rok: 2026, miesiac: 12, dzien: 25 }
const ms = (dzien: number, godz = 12) => Date.UTC(2026, 11, dzien, godz)
const etap = (nazwa: string, zamkniety: number | null): Etap => ({
  id: nazwa, nazwa, rodzaj: 'praca', cel: '', zacznijOd: '', materialy: '', gotoweGdy: '', dni: 2, czekaNa: [], czekamDo: null, zamkniety, wynik: '',
})
const zadanie = (tytul: string, z: Partial<Zadanie>): Zadanie => ({
  id: tytul, tytul, kontekst: '', termin: null, zrodlo: null, etapy: [etap('A', null)], utworzono: 0, zmieniono: 0, zamkniete: null, ...z,
})
const wyd = (tytul: string, dzien: number, dni = 1): Wydarzenie => ({
  id: tytul, tytul, kategoria: 'INNE', rok: 2026, miesiac: 12, dzien, dni, calyDzien: false, godzina: null, godzinaDo: null, budynek: null, sala: null, osoby: [], dzienWolny: false,
})
const strona = (dzienne: number[], sezonowa = false) =>
  ({ ok: true, dane: { sezonowa, dzienne: dzienne.map((klikniecia) => ({ data: '', klikniecia, wyswietlenia: 0 })) } }) as unknown as WynikStrony
const zrodla = (n: Partial<ZrodlaRaportu> = {}): ZrodlaRaportu => ({
  dzis: DZIS, zadania: [], liczniki: null, strony: [], naDzis: [], decyzje: [],
  planer: { wydarzenia: [], sesja: { wlaczony: false, od: null, przez: null }, sklad: [], propozycje: 0, ok: true } as unknown as ZrodlaRaportu['planer'],
  ...n,
})

describe('raportTygodnia', () => {
  it('zamknięte: tylko z ostatnich 7 dni, całe zadania i same etapy', () => {
    const r = raportTygodnia(zrodla({ zadania: [
      zadanie('Całe', { zamkniete: ms(20) }),
      zadanie('Dawne', { zamkniete: ms(18) }),
      zadanie('Etap', { etapy: [etap('Koncepcja', ms(24)), etap('Druk', null)] }),
    ] }))
    expect(r.zamkniete).toEqual([{ tytul: 'Etap', szczegol: 'etapy: Koncepcja' }, { tytul: 'Całe', szczegol: 'całe zadanie zamknięte' }])
  })
  it('tydzień zaczyna się o północy w Warszawie, nie w UTC', () => {
    // 18.12 o 23:30 UTC to w Warszawie już 19.12, pierwszy dzień raportu.
    expect(raportTygodnia(zrodla({ zadania: [zadanie('X', { zamkniete: Date.UTC(2026, 11, 18, 23, 30) })] })).zamkniete).toHaveLength(1)
  })
  it('ślizga się to, co po czasie; zamknięte zadania nie', () => {
    const r = raportTygodnia(zrodla({ zadania: [zadanie('Po czasie', { termin: '2026-12-20' }), zadanie('Zamknięte', { termin: '2026-12-01', zamkniete: 1 }), zadanie('Luz', { termin: '2027-06-01' })] }))
    expect(r.slizgaSie.map((x) => x.tytul)).toEqual(['Po czasie'])
    expect(r.slizgaSie[0].szczegol).toMatch(/etap „A”, spóźnione o \d+ dni/)
  })
  it('kalendarz dzieli się na miniony i następny tydzień, wielodniowe się liczą', () => {
    const r = raportTygodnia(zrodla({ planer: { ...zrodla().planer, wydarzenia: [wyd('Stare', 10), wyd('Obóz', 17, 3), wyd('Dziś', 25), wyd('Jutro', 26)] } }))
    expect(r.byloWKalendarzu).toEqual([{ tytul: 'Obóz', szczegol: '17.12-19.12' }, { tytul: 'Dziś', szczegol: '25.12' }])
    expect(r.przedNami.map((x) => x.tytul)).toEqual(['Jutro'])
  })
  it('strony: tydzień do tygodnia, bez sezonowych i bez niepełnej historii', () => {
    const dwaTygodnie = [...Array(7).fill(1), ...Array(7).fill(3)]
    expect(raportTygodnia(zrodla({ strony: [strona([9, ...dwaTygodnie]), strona(dwaTygodnie, true), strona([5])] })).strony).toEqual({ teraz: 21, przedtem: 7 })
    expect(raportTygodnia(zrodla({ strony: [strona([5])] })).strony).toBeNull()
  })
  it('odhaczone: tylko z tego tygodnia, bez odłożonych, same liczby po module', () => {
    const d = (id: string, kiedy: number, rodzaj: 'zrobione' | 'odlozone' = 'zrobione') => ({ id, rodzaj, kiedy, doDnia: null })
    const r = raportTygodnia(zrodla({ decyzje: [d('planer:kolizja:2026-12-28:Jula', ms(24)), d('skrzynka:a:1', ms(20)), d('skrzynka:b:1', ms(21)), d('skrzynka:c:1', ms(10)), d('orbita:x', ms(24), 'odlozone'), d('obce:1', ms(24))] }))
    expect(r.odhaczone).toEqual([{ obszar: 'skrzynka', ile: 2 }, { obszar: 'planer', ile: 1 }])
    expect(JSON.stringify(r)).not.toContain('Jula')
  })
  it('tematy maili nie trafiają do raportu, awarie są nazwane', () => {
    const r = raportTygodnia(zrodla({ zadania: null, naDzis: [
      { id: '1', obszar: 'skrzynka', pilnosc: 'pilne', tytul: 'Odpisz: poufne', link: '/' },
      { id: '2', obszar: 'dziennik', pilnosc: 'dzis', tytul: 'Budżet', link: '/' },
    ] }))
    expect(JSON.stringify(r)).not.toContain('poufne')
    expect(r.czeka).toEqual([{ obszar: 'dziennik', ile: 1 }])
    expect(r.zawiodly).toEqual(['Orbita', 'Skrzynka'])
  })
})
