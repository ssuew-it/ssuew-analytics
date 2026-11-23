import { describe, it, expect } from 'vitest'
import { DOMYSLNE_PRZELACZNIKI } from './domyslne'
import { trybDzialania } from './dzialania'
import type { RodzajDzialania } from './typy'

const RODZAJE: RodzajDzialania[] = ['etykieta', 'archiwum', 'autozwrotka', 'szkic']

describe('trybDzialania', () => {
  it('domyślne przełączniki: każda akcja tylko próbnie', () => {
    for (const r of RODZAJE) expect(trybDzialania(DOMYSLNE_PRZELACZNIKI, r)).toBe('probnie')
  })

  it('tryb próbny wygrywa z włączonym przełącznikiem akcji', () => {
    expect(trybDzialania({ ...DOMYSLNE_PRZELACZNIKI, trybProbny: true, etykiety: true }, 'etykieta')).toBe('probnie')
  })

  it('bez trybu próbnego etykiety i archiwum wykonują się przy włączonych etykietach', () => {
    const p = { ...DOMYSLNE_PRZELACZNIKI, trybProbny: false, etykiety: true }
    expect(trybDzialania(p, 'etykieta')).toBe('wykonaj')
    expect(trybDzialania(p, 'archiwum')).toBe('wykonaj')
    expect(trybDzialania(p, 'autozwrotka')).toBe('probnie')
    expect(trybDzialania(p, 'szkic')).toBe('probnie')
  })

  it('autozwrotka i szkice mają własne przełączniki', () => {
    const p = { ...DOMYSLNE_PRZELACZNIKI, trybProbny: false, autozwrotka: true, szkice: true }
    expect(trybDzialania(p, 'autozwrotka')).toBe('wykonaj')
    expect(trybDzialania(p, 'szkic')).toBe('wykonaj')
    expect(trybDzialania(p, 'etykieta')).toBe('probnie')
  })
})
