import { describe, expect, it } from 'vitest'
import { nieznaneLiczby } from './liczby'

const DANE = JSON.stringify({
  kpi: [{ nazwa: 'Zimowa', wartosc: 28, poprzednia: 47, zmianaRr: '-40%' }],
  konwersja: 24, srednia: 3.81, wyswietlenia: 12450,
  wydarzenie: { od: '07.01.2027', do: '09.01.2027', czas: '18:00' }, okres: '2026-12-01 - 2026-12-28',
})
const nieznane = (tekst: string) => nieznaneLiczby(tekst, [DANE])

describe('nieznaneLiczby', () => {
  it('przepuszcza liczby z danych w polskim zapisie i zaokrągleniu', () => {
    expect(nieznane('Spadek z 47 do 28, czyli o 40%. Średnio 3,8 semestru, konwersja 24,0%, 12 450 wyświetleń.')).toEqual([])
  })

  it('wyłapuje liczby wymyślone', () => {
    expect(nieznane('Spadek o 55% i 319 zgłoszeń.')).toEqual(['55%', '319'])
  })

  it('daty rozumie w każdym zapisie, a zmyślone wyłapuje', () => {
    expect(nieznane('Półmetek 07.01-09.01, czyli 7-9 stycznia 2027 o 18:00. Dane do 28 grudnia.')).toEqual([])
    expect(nieznane('Zebranie 15.01 o 19:30, a potem 21 lutego.')).toEqual(['21 lutego', '15.01', '19:30'])
  })

  it('nie czepia się małych liczebników, roczników i nazw z cyframi', () => {
    expect(nieznane("3 sprawy na 2 tygodnie w 2027 roku, J'26 i JWK26.")).toEqual([])
    expect(nieznane('Wzrost o 7%.')).toEqual(['7%'])
  })
})
