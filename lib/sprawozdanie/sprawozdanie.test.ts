import { describe, expect, it } from 'vitest'
import { zbierzBilans } from './bilans'
import { sprawdzPoprawki } from './poprawki'
import { kpi, projekt, puste, rekrutacja, wydarzenie } from './przyklad'
import { odmiana, szkic } from './szkic'
import { opisZakresu, wybranyZakres, zakresyDoWyboru } from './zakres'

const TERAZ = new Date('2026-12-26T12:00:00+01:00')
const DZIS = { rok: 2026, miesiac: 12, dzien: 26 }
const PO = { rok: 2028, miesiac: 1, dzien: 1 }
const rok = opisZakresu('2026', TERAZ)!
const ms = (s: string) => new Date(s).getTime()

describe('zakres', () => {
  it('rok obejmuje oba semestry i kończy się ostatniego dnia miesiąca', () => {
    expect(rok).toMatchObject({ okres: '2026/2027', trwa: true, od: { rok: 2026, miesiac: 10, dzien: 1 } })
    expect(rok.semestry.map((s) => s.id)).toEqual(['2026Z', '2026L'])
    expect(rok.do.rok).toBe(2027)
    expect(opisZakresu('2026', new Date('2028-01-01'))!.trwa).toBe(false)
  })
  it('do wyboru jest tylko to, co się zaczęło', () => {
    expect(zakresyDoWyboru(TERAZ).map((z) => z.id)).toEqual(['2026', '2026Z'])
  })
  it('nieznany adres daje bieżący rok', () => {
    for (const id of ['x', undefined, '1999', '2026L']) expect(wybranyZakres(id, TERAZ).id).toBe('2026')
    expect(wybranyZakres('2026Z', TERAZ).id).toBe('2026Z')
  })
})

describe('bilans', () => {
  it('w trwającym okresie nie liczy planów ani dni wolnych', () => {
    const b = zbierzBilans(rok, { ...puste(), wydarzenia: [
      wydarzenie({}), wydarzenie({ kategoria: 'PROJEKTY', tytul: 'Gala', miesiac: 12, dzien: 26 }),
      wydarzenie({ miesiac: 12, dzien: 27 }), wydarzenie({ dzienWolny: true }), wydarzenie({ rok: 2026, miesiac: 9, dzien: 30 }),
    ] }, DZIS)
    expect(b.wydarzenia).toMatchObject({ razem: 2, najwazniejsze: [{ tytul: 'Gala', kiedy: '26.12.2026' }] })
    expect(b.wydarzenia!.miesiace.map((m) => m.nazwa)).toEqual(['październik', 'listopad', 'grudzień'])
  })
  it('zadania i sprawy liczy po dacie w czasie warszawskim', () => {
    const z = (id: string, zamkniete: number | null) => ({ id, tytul: id, zamkniete, etapy: [{ zamkniety: zamkniete }] })
    const s = (status: string, kategoria: string, kiedy: string, organizacja: string | null) => ({ status, kategoria, organizacja, ostatnia: { kiedy: ms(kiedy) } })
    const b = zbierzBilans(rok, { ...puste(),
      zadania: [z('w', ms('2026-10-01T00:30:00+02:00')), z('przed', ms('2026-09-30T23:30:00+02:00')), z('otwarte', null)] as never,
      sprawy: [s('zalatwiona', 'promocja', '2026-11-01', 'A'), s('nowa', 'studenci', '2026-11-02', 'A'), s('pominieta', 'promocja', '2026-11-02', 'B'), s('nowa', 'automat', '2026-11-02', null)] as never,
    }, DZIS)
    expect(b.zadania).toEqual({ zamkniete: ['w'], etapy: 1, otwarte: 1 })
    expect(b.skrzynka).toEqual({ sprawy: 2, zalatwione: 1, organizacje: 1 })
  })
  it('dobiera rekrutacje, projekty i KPI okresu, z rokiem poprzednim', () => {
    const p = puste()
    p.arkusz = { ...p.arkusz, rekrutacje: [rekrutacja('jesien', 2026, 80, 30), rekrutacja('wiosna', 2027, 20, 9), rekrutacja('wiosna', 2026, 5, 5)], projekty: [projekt('Gala', 300), projekt('Stara', 9, '2025/2026')], punkty: [kpi('Bieg', '2025/2026', 50), kpi('Bieg', '2026/2027', 75), kpi('Dawny', '2025/2026', 1)] }
    const b = zbierzBilans(rok, p, PO)
    expect(b.rekrutacje.map((r) => r.przyjeci)).toEqual([30, 9])
    expect(b.projekty).toMatchObject({ uczestnicy: 300, plan: 5000, wydane: 4200 })
    expect(b.kpi).toEqual([{ nazwa: expect.stringContaining('Bieg'), teraz: 75, przedtem: 50 }])
    expect(zbierzBilans(opisZakresu('2026Z', TERAZ)!, p, PO).rekrutacje).toHaveLength(1)
  })
  it('cel liczy się, gdy ostatnia adnotacja mówi „zrealizowany”', () => {
    const a = (celId: string, stanCelu: string, kiedy: string) => ({ celId, stanCelu, kiedy: ms(kiedy) })
    const wpis = { dzial: 'strategia', tytul: 'S', utworzono: 0, cele: [{ id: '1', tresc: 'Tak' }, { id: '2', tresc: 'Cofnięty' }], adnotacje: [a('1', 'zrealizowany', '2026-11-01'), a('2', 'zrealizowany', '2026-11-01'), a('2', 'realizowany', '2026-11-05')] }
    const b = zbierzBilans(rok, { ...puste(), ksiega: { otwartaKadencjaId: null, kadencje: [], wpisy: [wpis] as never } }, DZIS)
    expect(b.dziennik!.cele).toEqual(['Tak'])
  })
  it('nieodczytane źródło jest nazwane i nie udaje zera', () => {
    const b = zbierzBilans(rok, { ...puste(), wydarzenia: null, sprawy: null, strony: null }, DZIS)
    expect(b.wydarzenia).toBeNull()
    expect(b.zawiodly).toEqual(['Sesja Operacyjna', 'Skrzynka', 'Strony'])
  })
})

describe('szkic', () => {
  it('bez danych nie tworzy żadnej sekcji', () => {
    expect(szkic(rok, zbierzBilans(rok, puste(), DZIS))).toEqual([])
  })
  it('składa zdania po polsku, bez długich myślników', () => {
    const p = puste()
    p.arkusz = { ...p.arkusz, rekrutacje: [rekrutacja('jesien', 2026, 82, 31)], projekty: [projekt('Gala', 1)] }
    p.wydarzenia = [wydarzenie({}), wydarzenie({ kategoria: 'SSUEW', tytul: 'Adapciak' })]
    p.strony = [{ nazwa: 'Strona', klikniecia: 12345, wyswietlenia: 99999 }]
    const s = szkic(rok, zbierzBilans(rok, p, DZIS))
    const t = s.map((x) => `${x.tytul}\n${x.tekst}`).join('\n').replace(/[\u00a0\u202f]/g, ' ')
    expect(t).toContain('Odbyło się 2 wydarzenia: Zebrania 1, SSUEW 1.')
    expect(t).toContain('Jesienna 2026: 82 zgłoszenia, 31 osób przyjętych')
    expect(t).toContain('Gala, 1 uczestnik, 3 partnerów')
    expect(t).toContain('12 345 wejść')
    expect(t).not.toMatch(/[—–]|undefined|NaN|null/)
  })
  it('odmienia liczebniki', () => {
    expect([1, 2, 5, 12, 22, 0].map((n) => odmiana(n, 'a', 'b', 'c'))).toEqual(['1 a', '2 b', '5 c', '12 c', '22 b', '0 c'])
  })
})

describe('sprawdzPoprawki', () => {
  it('przepuszcza poprawne, odrzuca resztę', () => {
    expect(sprawdzPoprawki({ zakres: '2026Z', sekcje: { wstep: 'Tak' } })).toEqual({ zakres: '2026Z', sekcje: { wstep: 'Tak' } })
    for (const x of [null, {}, { zakres: '../x', sekcje: {} }, { zakres: '2026', sekcje: [] }, { zakres: '2026', sekcje: { a: 1 } }, { zakres: '2026', sekcje: { a: 'x'.repeat(20_001) } }, { zakres: '2026', sekcje: { 'A.b': '' } }]) expect(sprawdzPoprawki(x)).toBeNull()
  })
})
