import { describe, expect, it } from 'vitest'
import { naZadanie, sprawyZadan, ulozTablice, type ZadanieIt } from './zadania'

const TERAZ = Date.parse('2026-12-29T12:00:00Z')
const z = (n: Partial<ZadanieIt>): ZadanieIt => ({ id: 'a', tytul: 'Zadanie', projekt: null, kto: '', termin: null, link: null, stan: 'czeka', przypiete: false, zmiana: TERAZ, ...n })

describe('zadania IT', () => {
  it('przyjmuje dobre pola i odrzuca złe', () => {
    expect(naZadanie({ tytul: ' Nowe logo ', projekt: 'admin-os', kto: ' Ola ', termin: '2027-01-10', link: 'https://github.com/x', stan: 'robie', przypiete: true }))
      .toEqual({ tytul: 'Nowe logo', projekt: 'admin-os', kto: 'Ola', termin: '2027-01-10', link: 'https://github.com/x', stan: 'robie', przypiete: true })
    expect(naZadanie({ tytul: 'Samo' })).toEqual({ tytul: 'Samo', projekt: null, kto: '', termin: null, link: null, stan: 'czeka', przypiete: false })
    for (const x of [null, {}, { tytul: ' ' }, { tytul: 'a', stan: 'inny' }, { tytul: 'a', link: 'javascript:x' }, { tytul: 'a', termin: '2027-02-31' }, { tytul: 'a', projekt: 'obcy' }]) expect(naZadanie(x)).toBeNull()
  })

  it('przypięte na górze, potem po terminie; stare gotowe znikają', () => {
    const t = ulozTablice([z({ id: 'bez' }), z({ id: 'termin', termin: '2027-01-02' }), z({ id: 'pin', przypiete: true }), z({ id: 'g', stan: 'gotowe' }), z({ id: 'stare', stan: 'gotowe', zmiana: TERAZ - 15 * 86_400_000 })], TERAZ)
    expect(t.czeka.map((x) => x.id)).toEqual(['pin', 'termin', 'bez'])
    expect(t.gotowe.map((x) => x.id)).toEqual(['g'])
  })

  it('przypomina o terminie do trzech dni naprzód, o gotowych nie', () => {
    const s = (n: Partial<ZadanieIt>) => sprawyZadan([z(n)], { rok: 2026, miesiac: 12, dzien: 29 }).map((x) => [x.pilnosc, x.szczegol])
    expect(s({ termin: '2026-12-28' })).toEqual([['pilne', 'po terminie od 28.12.2026']])
    expect(s({ termin: '2026-12-29', kto: 'Ola' })).toEqual([['dzis', 'termin dzisiaj · Ola']])
    expect(s({ termin: '2027-01-01' })).toEqual([['wkrotce', 'termin 01.01.2027']])
    expect(s({ termin: '2027-01-02' })).toEqual([])
    expect(s({ termin: '2026-12-28', stan: 'gotowe' })).toEqual([])
  })
})
