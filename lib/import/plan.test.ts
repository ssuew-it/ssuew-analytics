import { describe, expect, it } from 'vitest'
import { zaplanuj, zZadania, type StanArkusza } from './plan'
import type { WierszImportu } from './typy'

const STAN = {
  rekrutacje: [{ id: 'r1', edycja: 'J’25', sezon: 'jesien', rok: 2025, zgloszenia: 100, przyjeci: 40, created_at: '1' }],
  kohorty: [], projekty: [{ id: 'p1', projekt: 'Gala', edycja: '2025/2026', budzet_plan: 5000, uczestnicy: 0, created_at: '1' }],
  kpi: [
    { id: 'stary', kategoria: 'SKS', nazwa: 'Maj', okres: '2024/2025', wartosc: 1, created_at: '1' },
    { id: 'nowszy', kategoria: 'SKS', nazwa: 'Maj', okres: '2024/2025', wartosc: 36, created_at: '2' },
  ],
  czlonkowie: [],
} as unknown as StanArkusza
const w = (zbior: WierszImportu['zbior'], pola: WierszImportu['pola']): WierszImportu => ({ zbior, pola })
const jeden = (x: WierszImportu) => zaplanuj([x], STAN)[0]

describe('zaplanuj', () => {
  it('znajduje edycję mimo innego apostrofu i pokazuje tylko różnice', () => {
    expect(jeden(w('rekrutacje', { edycja: "J'25", sezon: 'jesien', rok: 2025, zgloszenia: 138, przyjeci: 40 }))).toMatchObject({ stan: 'zmiana', id: 'r1', zmiany: [{ pole: 'zgloszenia', z: 100, na: 138 }] })
  })
  it('ta sama wartość to brak zmian, a z duplikatów liczy się nowszy', () => {
    expect(jeden(w('kpi', { kategoria: 'SKS', nazwa: 'Maj', okres: '2024/2025', wartosc: 36 }))).toMatchObject({ stan: 'bez-zmian', id: 'nowszy' })
  })
  it('nowy wiersz bez wymaganej liczby jest błędem, istniejący nie', () => {
    expect(jeden(w('rekrutacje', { edycja: "W'26", sezon: 'wiosna', rok: 2026, zgloszenia: 18 })).blad).toBe('brakuje: przyjęci')
    expect(jeden(w('rekrutacje', { edycja: "J'25", zgloszenia: 101 })).stan).toBe('zmiana')
  })
  it('projekt wystarczy nazwać; pola, których nie ma, nie są ruszane', () => {
    expect(jeden(w('projekty', { projekt: 'Bal', edycja: '2025/2026' })).stan).toBe('nowy')
    expect(jeden(w('projekty', { projekt: 'gala', edycja: '2025/2026', uczestnicy: 300 })).zmiany).toEqual([{ pole: 'uczestnicy', z: 0, na: 300 }])
  })
  it.each([
    [w('kpi', { kategoria: 'SKS', nazwa: 'Maj', okres: '', wartosc: 1 }), 'brak nazwy albo okresu'],
    [w('kpi', { kategoria: 'SKS', nazwa: 'Maj', okres: '2025/2026', wartosc: -1 }), 'zła liczba: wartość'],
    [w('rekrutacje', { edycja: "J'25", zgloszenia: 1.5 }), 'zgłoszenia to liczba całkowita, a jest 1,5'],
    [w('rekrutacje', { edycja: "J'25", zgloszenia: 10 }), 'przyjętych więcej niż zgłoszeń'],
    [w('projekty', { projekt: 'Gala', edycja: 'zeszła' }), 'edycja projektu to rok akademicki, np. 2025/2026'],
  ])('odrzuca %#', (x, blad) => expect(jeden(x).blad).toBe(blad))
})

describe('zZadania', () => {
  it('wycina nieznane pola, a id z przeglądarki nie przechodzi', () => {
    expect(zZadania([{ zbior: 'kpi', pola: { id: 'x', wartosc: 1, created_at: 'y' } }])).toEqual([{ zbior: 'kpi', pola: { wartosc: 1 } }])
  })
  it('nieznany zbiór odrzuca całość', () => {
    expect(zZadania([{ zbior: 'kody', pola: {} }])).toBeNull()
    expect(zZadania('x')).toBeNull()
  })
})
