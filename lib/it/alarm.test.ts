import { describe, expect, it } from 'vitest'
import { zlozAlarm } from './alarm'

const T = Date.parse('2026-12-31T12:00:00Z')
const a = (nr: number, koniec: number | null = null, projekt = 'crmp-system') => ({ projekt, nr, url: 'u', od: T, do: koniec })
const MIN = 60_000

describe('zlozAlarm', () => {
  it('ogłasza awarię raz, a potem powrót z czasem trwania', () => {
    const pierwszy = zlozAlarm({ otwarte: [], ostatni: 4 }, [a(5)])
    expect(pierwszy.powiadomienia).toMatchObject([{ tytul: 'Nie działa: CRA', tag: 'awaria-crmp-system', link: '/it' }])
    const drugi = zlozAlarm(pierwszy.stan, [a(5)])
    expect(drugi.powiadomienia).toEqual([])
    const powrot = zlozAlarm(drugi.stan, [a(5, T + 30 * MIN)])
    expect(powrot.powiadomienia).toMatchObject([{ tytul: 'Znowu działa: CRA', tresc: 'Strona nie działała 30 min.' }])
    expect(zlozAlarm(powrot.stan, [a(5, T + 30 * MIN)]).powiadomienia).toEqual([])
  })
  it('awaria, która minęła między sprawdzeniami, nie ginie', () => {
    expect(zlozAlarm({ otwarte: [], ostatni: 4 }, [a(5, T + MIN, 'ssuew-analytics')]).powiadomienia).toHaveLength(1)
  })
  it('pierwsze uruchomienie nie wysyła historii, tylko to, co leży teraz', () => {
    expect(zlozAlarm(null, [a(1, T + MIN), a(2)]).powiadomienia.map((p) => p.tytul)).toEqual(['Nie działa: CRA'])
  })
  it('zgłoszenie o nieznanej stronie nie trafia na telefon', () => {
    expect(zlozAlarm(null, [a(9, null, 'cokolwiek')])).toEqual({ stan: { otwarte: [], ostatni: 0 }, powiadomienia: [] })
  })
})
