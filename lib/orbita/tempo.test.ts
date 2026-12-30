import { describe, expect, it } from 'vitest'
import { etap, zadanie } from '@/components/orbita/test-dane'
import { tempoDla, tempoEtapow } from './tempo'

const DZIEN = 86_400_000
/** Zadanie, w którym etap „Projekt” trwał podaną liczbę dni. */
const po = (id: string, dni: number, nazwa = 'Projekt') =>
  zadanie(id, null, [etap({ nazwa: 'Koncepcja', zamkniety: 10 * DZIEN }), etap({ nazwa, zamkniety: (10 + dni) * DZIEN })], { utworzono: 8 * DZIEN })

describe('tempo etapów', () => {
  it('podpowiada medianę dopiero od trzech podobnych etapów', () => {
    expect(tempoDla(tempoEtapow([po('a', 4), po('b', 6)]), etap({ nazwa: 'Projekt' }))).toBeNull()
    expect(tempoDla(tempoEtapow([po('a', 4), po('b', 6), po('c', 30, ' projekt ')]), etap({ nazwa: 'PROJEKT' }))).toEqual({ dni: 6, ile: 3 })
  })
  it('pierwszy etap liczy się od utworzenia zadania', () => {
    expect(tempoDla(tempoEtapow([po('a', 1), po('b', 1), po('c', 1)]), etap({ nazwa: 'Koncepcja' }))).toEqual({ dni: 2, ile: 3 })
  })
  it('nie miesza pracy z czekaniem i pomija etapy odhaczone hurtem', () => {
    const t = tempoEtapow([po('a', 5), po('b', 5), po('c', 0), po('d', 0)])
    expect(tempoDla(t, etap({ nazwa: 'Projekt' }))).toBeNull()
    expect(tempoDla(tempoEtapow([po('a', 5), po('b', 5), po('c', 5)]), etap({ nazwa: 'Projekt', rodzaj: 'czekanie' }))).toBeNull()
  })
  it('etap bez nazwy nie dostaje podpowiedzi', () => {
    expect(tempoDla(tempoEtapow([po('a', 5, ''), po('b', 5, ''), po('c', 5, '')]), etap({ nazwa: '' }))).toBeNull()
  })
})
