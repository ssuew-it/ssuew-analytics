import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import vm from 'node:vm'

type Komorka = string | number | boolean

/**
 * Kod.gs działa u Google, więc tutaj dostaje atrapę arkusza: zwykłą tablicę
 * wierszy. Zakres zapisu liczony jest tak jak w Arkuszach - od 1.
 */
function skrypt(zakladki: Record<string, Komorka[][]>) {
  const arkusz = (nazwa: string) => {
    const w = zakladki[nazwa]
    if (!w) return null
    return {
      getDataRange: () => ({ getValues: () => w.map((r) => [...r]) }),
      getLastRow: () => w.length,
      getRange: (wiersz: number, kol: number) => ({
        setValues: (dane: Komorka[][]) =>
          dane.forEach((r, i) => {
            const cel = (w[wiersz - 1 + i] ??= [])
            r.forEach((v, j) => { cel[kol - 1 + j] = v })
          }),
        setValue: (v: Komorka) => { w[wiersz - 1][kol - 1] = v },
      }),
    }
  }
  let nr = 0
  const srodowisko = vm.createContext({
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: arkusz }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'tajne' }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Utilities: { getUuid: () => `uuid-${++nr}` },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t: string) => ({ setMimeType: () => t }),
    },
  })
  vm.runInContext(readFileSync(join(process.cwd(), 'apps-script/Kod.gs'), 'utf8'), srodowisko)
  return {
    zapisz: (tresc: object) =>
      JSON.parse(srodowisko.doPost({ postData: { contents: JSON.stringify({ token: 'tajne', ...tresc }) } })),
    seedKodow: () => vm.runInContext('SEED.kody', srodowisko) as unknown[],
  }
}

const KPI = ['id', 'kategoria', 'nazwa', 'okres', 'wartosc', 'created_at']

describe('Kod.gs - zapis do arkusza', () => {
  it('dopisuje wartości pod właściwe nagłówki, gdy kolumny są przestawione', () => {
    const z = { kpi_punkty: [['wartosc', 'uwagi', 'nazwa', 'kategoria', 'okres', 'id', 'created_at']] as Komorka[][] }
    const w = skrypt(z).zapisz({ t: 'kpi_punkty', op: 'insert', rows: [{ kategoria: 'SKS', nazwa: 'Maj', okres: '2026', wartosc: 7 }] })
    expect(w.ok).toBe(true)
    expect(z.kpi_punkty[1].slice(0, 6)).toEqual([7, '', 'Maj', 'SKS', '2026', 'uuid-1'])
  })

  it('odmawia dopisania, gdy brakuje nagłówka', () => {
    const z = { kpi_punkty: [['id', 'kategoria', 'nazwa']] as Komorka[][] }
    const w = skrypt(z).zapisz({ t: 'kpi_punkty', op: 'insert', rows: [{ kategoria: 'SKS', nazwa: 'Maj' }] })
    expect(w).toMatchObject({ ok: false, kod: 500 })
    expect(z.kpi_punkty).toHaveLength(1)
  })

  it.each(['update', 'upsert'])('%s zmienia tylko przesłane pola i nie rusza obcych kolumn', (op) => {
    const z = {
      kpi_punkty: [
        ['uwagi', 'wartosc', 'id', 'kategoria', 'nazwa', 'okres', 'created_at'],
        ['notatka', 5, 'a', 'SKS', 'Maj', '2026', 'wtedy'],
      ] as Komorka[][],
    }
    const w = skrypt(z).zapisz({ t: 'kpi_punkty', op, rows: [{ id: 'a', wartosc: 9 }] })
    expect(z.kpi_punkty[1]).toEqual(['notatka', 9, 'a', 'SKS', 'Maj', '2026', 'wtedy'])
    expect(w.rows[0]).toMatchObject({ id: 'a', nazwa: 'Maj', wartosc: 9 })
  })

  it('nowy wiersz z upsert też trafia pod właściwe nagłówki', () => {
    const z = { kpi_punkty: [[...KPI].reverse()] as Komorka[][] }
    skrypt(z).zapisz({ t: 'kpi_punkty', op: 'upsert', rows: [{ kategoria: 'SKS', nazwa: 'Maj', okres: '2026', wartosc: 7 }] })
    expect(z.kpi_punkty[1].slice(1)).toEqual([7, '2026', 'Maj', 'SKS', 'uuid-1'])
  })

  it('tekst zaczynający się od = zapisuje jako tekst, nie formułę', () => {
    const z = { kpi_punkty: [KPI] as Komorka[][] }
    skrypt(z).zapisz({ t: 'kpi_punkty', op: 'insert', rows: [{ kategoria: 'SKS', nazwa: '=IMPORTXML("x")', okres: '2026' }] })
    expect(z.kpi_punkty[1][2]).toBe('\'=IMPORTXML("x")')
  })

  it('listę liczb zapisuje jako tekst - inaczej "1,1" staje się liczbą, a "1,1,1" datą', () => {
    const z = { czlonkowie: [['id', 'kohorta_edycja', 'imie_nazwisko', 'status', 'aktywnosc', 'created_at']] as Komorka[][] }
    skrypt(z).zapisz({ t: 'czlonkowie', op: 'insert', rows: [{ imie_nazwisko: 'A', aktywnosc: [1, 1] }, { imie_nazwisko: 'B', aktywnosc: [] }] })
    expect(z.czlonkowie.slice(1).map((r) => r[4])).toEqual(["'1,1", ''])
  })

  it('nadaje id wierszom dopisanym ręcznie, a pustych nie rusza', () => {
    const z = {
      kpi_punkty: [KPI, ['', 'SKS', 'Maj', '2026', 3, ''], ['', '', '', '', '', ''], ['b', 'SKS', 'Lipiec', '2026', 4, '']] as Komorka[][],
    }
    skrypt(z).zapisz({ t: 'kpi_punkty', op: 'update', rows: [{ id: 'b', wartosc: 5 }] })
    expect(z.kpi_punkty.map((r) => r[0])).toEqual(['id', 'uuid-1', '', 'b'])
  })

  it('nie zakłada działającego kodu dostępu - repozytorium jest publiczne', () => {
    expect(skrypt({}).seedKodow()).toEqual([])
  })
})
