import { describe, expect, it } from 'vitest'
import { rozbijTabele } from './komorki'
import { rozpoznaj, type OpcjeRozpoznania } from './rozpoznaj'

const OPCJE: OpcjeRozpoznania = { okres: '2025/2026', kategoria: 'Wydarzenia', edycja: '', serie: [{ kategoria: 'Koordynatorzy', nazwa: 'Graduation' }] }
const z = (t: string, o: Partial<OpcjeRozpoznania> = {}) => rozpoznaj(rozbijTabele(t), { ...OPCJE, ...o })
const kpi = (r: ReturnType<typeof z>) => r.wiersze.filter((w) => w.zbior === 'kpi').map((w) => `${w.pola.kategoria}/${w.pola.nazwa}/${w.pola.okres}=${w.pola.wartosc}`)

/** Układ arkusza „KPI SSUEW” - liczby zmyślone. */
const ARKUSZ = [
  'KPI ogólne:', '\t', 'PRZYJĘCI DZIAŁACZE',
  '\tLiczba zgłoszeń\tLiczba przyjętych\tCzłonkostwo za 1. podejściem',
  'Rekrutacja Jesienna 24\t150\t40\t30', 'Rekrutacja Jesienna 25 \t140\t45\t38', 'Wzrost/spadek \t0,93\t1,18\t1,26',
  'Rekrutacja Wiosenna 26\t18\t11\t',
  'OBECNOŚĆ NA SKS', 'Miesiąc / 2425\tLiczba obecnych\tMiesiąc / 2526\tLiczba obecnych\tStosunek / rok do roku',
  'Październik 2024\t48\tPaździernik 2025\t45\t0,9375\tn/a', 'Kwiecień 2025\t46\tKwiecień 2026\t\t0\t0', 'maj 2025\t36\tmaj 2026\t\t0\t#DIV/0!',
  'ZAPISANI NA WYDARZENIA WEWNĘTRZNE', '\tLiczba zgłoszeń', 'JWK 2024\t43', 'JWK 2025\t52', 'Wzrost/spadek\t1,2', 'Gala 2025 \t64', 'Gala 2026\t',
  'STOSUNEK ZWROTNOŚCI ZIMOWEJ ANKIETY ZARZĄDU', '\tLiczba odpowiedzi', 'Ankieta Zimowa Zarządu 24/25\t47', 'Ankieta Zimowa Zarządu 25/26\t28',
  'ILOŚĆ APLIKACJI NA KOORDYNATORÓW', '\tLiczba zgłoszeń\t\tLiczba zgłoszeń\tStosunek do poprzedniej edycji',
  'DA 2024\t1\tDA 2025\t3\t3', 'Graduetion 2025\t1\tGraduetion 2026\t2\t2', 'UElcome 2025\t0\tUElcome 2026\tn/a\t#VALUE!',
].join('\n')

describe('rozpoznaj: arkusz KPI wklejony w całości', () => {
  const r = z(ARKUSZ)
  it('rekrutacje z nazw wierszy', () => {
    expect(r.wiersze.filter((w) => w.zbior === 'rekrutacje').map((w) => w.pola)).toEqual([
      { edycja: "J'24", sezon: 'jesien', rok: 2024, zgloszenia: 150, przyjeci: 40 },
      { edycja: "J'25", sezon: 'jesien', rok: 2025, zgloszenia: 140, przyjeci: 45 },
      { edycja: "W'26", sezon: 'wiosna', rok: 2026, zgloszenia: 18, przyjeci: 11 },
    ])
  })
  it('KPI trafiają do właściwych kategorii i roczników, puste odpadają', () => {
    expect(kpi(r).sort()).toEqual([
      'Ankieta/Zimowa Zarządu/2024/2025=47', 'Ankieta/Zimowa Zarządu/2025/2026=28',
      'Koordynatorzy/DA/2024/2025=1', 'Koordynatorzy/DA/2025/2026=3',
      'Koordynatorzy/Graduation/2024/2025=1', 'Koordynatorzy/Graduation/2025/2026=2',
      'Koordynatorzy/UElcome/2024/2025=0',
      'SKS/Kwiecień/2024/2025=46', 'SKS/Maj/2024/2025=36', 'SKS/Październik/2024/2025=48', 'SKS/Październik/2025/2026=45',
      // Gala 2026 jest pusta, ale nadal mówi, że Gala 2025 to poprzedni rocznik.
      'Wydarzenia/Gala/2024/2025=64', 'Wydarzenia/JWK/2024/2025=43', 'Wydarzenia/JWK/2025/2026=52',
    ])
  })
  it('zna rocznik, a sum i stosunków nie zgłasza jako problemów', () => {
    expect(r.okresZTabeli).toBe('2025/2026')
    expect(r.bezKategorii).toBe(false)
    expect(r.pominiete).toEqual([])
    expect(r.wiersze.some((w) => w.blad)).toBe(false)
  })
  it('poprawiona nazwa jest nazwana', () => {
    expect(r.wiersze.find((w) => w.pola.nazwa === 'Graduation')?.uwaga).toBe('w tabeli: Graduetion')
  })
})

describe('rozpoznaj: zwykłe tabele z nagłówkiem', () => {
  it('rekrutacje', () => {
    expect(z('Edycja\tZgłoszenia\tPrzyjęci\nJ26\t120\t40').wiersze).toEqual([{ zbior: 'rekrutacje', pola: { edycja: "J'26", sezon: 'jesien', rok: 2026, zgloszenia: 120, przyjeci: 40 } }])
  })
  it('kohorty z „w toku”', () => {
    expect(z("Edycja\tLiczebność\tŚrednia retencja\tMax\tW toku\nJ'25\t45\t1,8\t3\ttak").wiersze[0].pola).toMatchObject({ n_czlonkow: 45, avg_retention_sem: 1.8, max_retention_sem: 3, in_progress: true })
  })
  it('projekty: puste pola nie trafiają do zapisu, a tekst zamiast liczby jest błędem', () => {
    const r = z('Projekt\tEdycja\tBudżet przyznany\tBudżet wydany\tUczestnicy\nGala\t2025/26\t12 000 zł\t\t300\nBal\t\tdużo\t\t')
    expect(r.wiersze[0]).toEqual({ zbior: 'projekty', pola: { projekt: 'Gala', edycja: '2025/2026', budzet_plan: 12000, uczestnicy: 300 } })
    expect(r.wiersze[1].blad).toMatch(/dużo/)
  })
  it('KPI z rokiem w kolumnach', () => {
    expect(kpi(z('Nazwa\t2024/2025\t2025/2026\nWigilia\t83\t77'))).toEqual(['Wydarzenia/Wigilia/2024/2025=83', 'Wydarzenia/Wigilia/2025/2026=77'])
  })
  it('lista osób bierze edycję z opcji, a bez niej prosi o wybór', () => {
    const t = 'Imię i Nazwisko\tilość semestrów jako aktywny członek\tAKTYWNY PRZEZ (TYLKO DO ZAKOŃCZONYCH)\nAnna Próbna\t3\tN/A\nJan Próbny\t2\t2\nśrednio\t2,5\t'
    expect(z(t, { edycja: "J'24" }).wiersze.map((w) => w.pola)).toEqual([
      { kohorta_edycja: "J'24", imie_nazwisko: 'Anna Próbna', aktywnosc: [1, 1, 1] },
      { kohorta_edycja: "J'24", imie_nazwisko: 'Jan Próbny', status: 'nieaktywny', aktywnosc: [1, 1] },
    ])
    expect(z(t).bezEdycji).toBe(true)
    expect(z(t).wiersze[0].blad).toMatch(/edycję/)
  })
})

describe('rozpoznaj: przypadki brzegowe', () => {
  it('przepisane ręcznie, bez kategorii', () => {
    const r = z('JWK 2025: 52\nWigilia 77')
    expect(kpi(r)).toEqual(['Wydarzenia/Wigilia/2025/2026=77', 'Wydarzenia/JWK/2025/2026=52'].sort((a, b) => a.localeCompare(b) * -1).sort())
    expect(r.bezKategorii).toBe(true)
  })
  it('rok spoza rocznika tabeli to błąd, a nie zgadywanie', () => {
    expect(z('JWK 2022\t50').wiersze[0].blad).toMatch(/2025\/2026/)
  })
  it('ta sama pozycja z dwoma wynikami - oba z błędem; identyczna - raz', () => {
    expect(z("J'25\t10\t5\nJ'25\t12\t5").wiersze.map((w) => !!w.blad)).toEqual([true, true])
    expect(z("J'25\t10\t5\nJ'25\t10\t5").wiersze).toHaveLength(1)
  })
  it('czego nie rozumie, to mówi', () => {
    expect(z('jakaś notatka').pominiete).toEqual([{ nr: 1, tekst: 'jakaś notatka', powod: 'sam tekst, bez liczby' }])
  })
})
