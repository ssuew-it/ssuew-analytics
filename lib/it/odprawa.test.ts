import { beforeEach, describe, expect, it, vi } from 'vitest'
const m = vi.hoisted(() => ({ adresy: vi.fn(), zajmij: vi.fn(), zwolnij: vi.fn(), wyslij: vi.fn(), repo: vi.fn(), sprawy: vi.fn(), podlaczone: true }))
vi.mock('./zespolDane', () => ({ czytajAdresyOdprawy: m.adresy, zajmijOdprawe: m.zajmij, zwolnijOdprawe: m.zwolnij, sprawyZespolu: m.sprawy }))
vi.mock('./karty', () => ({ czytajItZKartami: m.repo }))
vi.mock('./dane', () => ({ itPodlaczone: () => m.podlaczone }))
vi.mock('@/lib/skrzynka/synchronizacja', () => ({ wyslijMailSystemowy: m.wyslij }))
import type { RepoIt } from './model'
import { htmlOdprawy, tekstOdprawy, tematOdprawy, zlozOdprawe } from './odprawa'
import { poniedzialkowaOdprawa } from './odprawaWysylka'

const PON = new Date('2026-12-28T05:00:00Z')
const T = PON.getTime()
const DZIEN = 86_400_000
const repo: RepoIt = {
  nazwa: 'crmp', url: 'https://github.com/o/crmp', strona: null, vercel: null, glowna: 'main', zmiana: T, testy: 'ok', galezie: [], uciete: false, naStart: [],
  pr: [{ nr: 3, tytul: 'Nowe <b>sale</b>', url: 'https://p', autor: 'ola', od: T - 3 * DZIEN, stan: 'czeka', testy: 'ok' }],
  zmiany: [{ id: 'a', opis: 'feat: kalendarz sal', kiedy: T - DZIEN, autor: 'ola' }, { id: 'b', opis: 'fix: stare', kiedy: T - 9 * DZIEN, autor: 'ola' }],
  awarie: [{ projekt: 'baza-kz', nr: 1, url: 'https://i', od: T - 2 * DZIEN, do: T - 2 * DZIEN + 1_800_000 }, { projekt: 'x', nr: 2, url: 'https://j', od: T - 20 * DZIEN, do: T - 19 * DZIEN }],
}

beforeEach(() => {
  for (const f of [m.adresy, m.zajmij, m.zwolnij, m.wyslij, m.repo, m.sprawy]) f.mockReset()
  m.adresy.mockResolvedValue(['a@x.pl', 'b@x.pl'])
  m.zajmij.mockResolvedValue(true)
  m.repo.mockResolvedValue([repo])
  m.sprawy.mockResolvedValue([])
  m.zwolnij.mockResolvedValue(undefined)
  m.podlaczone = true
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('treść odprawy', () => {
  const o = zlozOdprawe([repo], [], PON)
  it('bierze tylko ostatni tydzień', () => {
    expect(o.wdrozone.map((w) => w.tekst)).toEqual(['Kalendarz sal'])
    expect(o.awarie.map((a) => a.projekt)).toEqual(['baza-kz'])
    expect(o.sprawy.map((s) => s.tytul)).toEqual(['Sprawdź PR w crmp: Nowe <b>sale</b>'])
  })
  it('zabezpiecza HTML i mówi, ile trwała awaria', () => {
    expect(tematOdprawy(o)).toBe('Zespół IT w D.E.C.K.: odprawa 28.12')
    expect(htmlOdprawy(o, 'https://d')).toContain('Nowe &lt;b&gt;sale&lt;/b&gt;')
    expect(tekstOdprawy(o, 'https://d')).toContain('CRM Samorządu: nie działała 30 min')
  })
})

describe('poniedziałkowa wysyłka', () => {
  it('tylko w poniedziałek, tylko z adresami, tylko raz', async () => {
    expect(await poniedzialkowaOdprawa(new Date('2026-12-29T05:00:00Z'))).toBe('nie-dzis')
    m.adresy.mockResolvedValueOnce([])
    expect(await poniedzialkowaOdprawa(PON)).toBe('wylaczona')
    m.zajmij.mockResolvedValueOnce(false)
    expect(await poniedzialkowaOdprawa(PON)).toBe('juz-wyslana')
    expect(m.wyslij).not.toHaveBeenCalled()
  })
  it('każdy dostaje osobny mail; jeden zły adres nie zatrzymuje reszty', async () => {
    m.wyslij.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(undefined)
    expect(await poniedzialkowaOdprawa(PON)).toBe('wyslana')
    expect(m.wyslij.mock.calls.map(([x]) => x.do)).toEqual(['a@x.pl', 'b@x.pl'])
    expect(m.zwolnij).not.toHaveBeenCalled()
  })
  it('gdy nic nie wyszło, zwalnia dzień', async () => {
    m.wyslij.mockRejectedValue(new Error('x'))
    expect(await poniedzialkowaOdprawa(PON)).toBe('blad')
    expect(m.zwolnij).toHaveBeenCalled()
  })
  it('milczący GitHub to nie „spokojny tydzień” - nie wysyła', async () => {
    m.repo.mockRejectedValueOnce(new Error('502'))
    expect(await poniedzialkowaOdprawa(PON)).toBe('blad')
    expect(m.wyslij).not.toHaveBeenCalled()
  })
})
