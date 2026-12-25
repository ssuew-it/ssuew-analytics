import { describe, it, expect } from 'vitest'
import type { PozycjaNaDzis } from './lista'
import { PREFIKS_TEMATU, htmlMaila, tekstMaila, tematMaila, trescPowiadomienia, type DanePoranne } from './tresc'

const DZIS = { rok: 2026, miesiac: 12, dzien: 25 }
const p = (n: Partial<PozycjaNaDzis> = {}): PozycjaNaDzis =>
  ({ id: 'a', obszar: 'skrzynka', pilnosc: 'pilne', tytul: 'Odpisz: <b>Dyplom</b>', szczegol: 'czeka 5 dni', link: '/skrzynka', ...n })
const D: DanePoranne = {
  dzis: DZIS, adres: 'https://deck.test',
  pozycje: [p(), p({ id: 'b', pilnosc: 'dzis', tytul: 'Regulamin: Koncepcja', szczegol: undefined, link: '/orbita' })],
  wydarzenia: [{ id: 'w', kiedy: 'dziś 18:00', tytul: 'Zebranie' }],
  odprawa: { podsumowanie: 'Spokojny dzień.', zagrozenia: [], dzis: ['Zadzwoń do RUSS'] },
}

describe('treść porannych powiadomień', () => {
  it('temat z liczbą spraw i datą, zawsze z prefiksem, po którym synchronizacja go pomija', () => {
    expect(tematMaila(D)).toBe(`${PREFIKS_TEMATU}: 2 sprawy (25.12)`)
  })

  it('tekst: sprawy z odnośnikami, kalendarz, odprawa', () => {
    const t = tekstMaila(D)
    expect(t).toContain('- Odpisz: <b>Dyplom</b> (czeka 5 dni)\n  https://deck.test/skrzynka')
    expect(t).toContain('dziś 18:00 Zebranie')
    expect(t).toContain('Spokojny dzień.')
    expect(t).toContain('Zadzwoń do RUSS')
  })

  it('HTML nie przepuszcza znaczników z tematów maili', () => {
    const h = htmlMaila(D)
    expect(h).toContain('Odpisz: &lt;b&gt;Dyplom&lt;/b&gt;')
    expect(h).toContain('href="https://deck.test/orbita"')
  })

  it('bez kalendarza i odprawy te części znikają', () => {
    const t = tekstMaila({ ...D, wydarzenia: [], odprawa: null })
    expect(t).not.toContain('W KALENDARZU')
    expect(t).not.toContain('ODPRAWA')
  })

  it('powiadomienie na telefon: liczba w tytule, pierwsze trzy sprawy w treści', () => {
    const pozycje = ['A', 'B', 'C', 'D'].map((tytul, i) => p({ id: String(i), tytul }))
    expect(trescPowiadomienia(pozycje)).toEqual({ tytul: '4 sprawy na dziś', tresc: 'A\nB\nC\ni jeszcze 1', link: '/', ile: 4 })
  })
})
