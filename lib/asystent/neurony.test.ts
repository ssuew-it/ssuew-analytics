import { expect, it } from 'vitest'
import { naDobe } from './neurony'

it('liczy, ile odpowiedzi mieści się w darmowym limicie', () => {
  expect(naDobe('szybki', { wejscie: 10_000, wyjscie: 1_000 })).toBe(84)
  expect(naDobe('mocny', { wejscie: 10_000, wyjscie: 2_000 })).toBe(22)
})
