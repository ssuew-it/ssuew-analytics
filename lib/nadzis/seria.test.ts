import { describe, expect, it } from 'vitest'
import { kolejnaSeria } from './seria'

describe('kolejnaSeria', () => {
  it('zaczyna od jednego i rośnie dzień po dniu', () => {
    expect(kolejnaSeria(null, '2026-12-22')).toEqual({ dzien: '2026-12-22', ile: 1 })
    expect(kolejnaSeria({ dzien: '2026-12-22', ile: 1 }, '2026-12-23')).toEqual({ dzien: '2026-12-23', ile: 2 })
  })
  it('drugi raz tego samego dnia nic nie dolicza', () => {
    expect(kolejnaSeria({ dzien: '2026-12-22', ile: 4 }, '2026-12-22')).toEqual({ dzien: '2026-12-22', ile: 4 })
  })
  it('weekend nie przerywa serii, opuszczony dzień roboczy tak', () => {
    // 2026-12-18 to piątek, 2026-12-21 poniedziałek.
    expect(kolejnaSeria({ dzien: '2026-12-18', ile: 5 }, '2026-12-21').ile).toBe(6)
    expect(kolejnaSeria({ dzien: '2026-12-18', ile: 5 }, '2026-12-22').ile).toBe(1)
  })
  it('działa przez zmianę roku', () => {
    expect(kolejnaSeria({ dzien: '2026-12-31', ile: 2 }, '2027-01-01').ile).toBe(3)
  })
})
