import { expect, it } from 'vitest'
import { oCoPytaja } from './pytania'

const m = (temat: string, kontakt: string | null, kategoria = 'studenci') => ({ id: `${temat}-${kontakt}`, temat, kontakt, kategoria }) as Parameters<typeof oCoPytaja>[0][number]

it('liczy tematy mimo odmiany i polskich liter', () => {
  const w = oCoPytaja([m('Pytanie o stypendium', 'a@x'), m('Stypendia rektora', 'b@x'), m('ZAPOMOGA', 'c@x'), m('Dom studencki', 'd@x')], [])
  expect(w.tematy).toEqual([{ temat: 'Stypendia i zapomogi', maile: 3, google: 0 }])
})
it('temat od mniej niż trzech osób nie jest pokazany, ale liczy się w „poza listą”', () => {
  const w = oCoPytaja([m('Skarga', 'a@x'), m('Skarga 2', 'a@x'), m('Skarga 3', 'a@x'), m('Dzień dobry', 'b@x')], [])
  expect(w).toEqual({ tematy: [], maile: 4, pozaLista: 4 })
})
it('poczta spoza studentów się nie liczy', () => {
  expect(oCoPytaja([m('Stypendium', 'a@x', 'reklamy')], []).maile).toBe(0)
})
it('zapytania z Google dokładają się do tych samych tematów', () => {
  const w = oCoPytaja([], [{ tekst: 'akademiki uew', wyswietlenia: 40 }, { tekst: 'akademik wrocław', wyswietlenia: 10 }, { tekst: 'samorząd uew', wyswietlenia: 900 }])
  expect(w.tematy).toEqual([{ temat: 'Akademiki', maile: 0, google: 50 }])
})
