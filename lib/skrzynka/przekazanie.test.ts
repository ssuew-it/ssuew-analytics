import { describe, it, expect, vi } from 'vitest'
import { ocenPrzekazanie, osobaAdresu, stanZPrzekazaniem, type StanPrzekazania } from './przekazanie'
import { kierunki } from './statusy'
import type { Adres, OsobaZespolu, StanSprawy, WiadomoscMeta } from './typy'

const NASZ = 'kontakt@samorzad.ue.wroc.pl'
const ANNA = 'anna@samorzad.ue.wroc.pl'
const STUDENT = '202015@student.ue.wroc.pl'
const ZESPOL: OsobaZespolu[] = [
  { imie: 'Anna', adresy: [ANNA, 'dniadaptacyjne@samorzad.ue.wroc.pl'], obszary: ['Dni Adaptacyjne'], kategorie: [] },
  { imie: 'Bartek', adresy: ['bartek@samorzad.ue.wroc.pl'], obszary: [], kategorie: [] },
]
const a = (email: string): Adres => ({ email, imie: '' })
const NIC: StanPrzekazania = { przypisana: null, przypisanaZrodlo: null, przekazanie: null }

function wiad(od: string, kiedy: number, doTo: string[], dw: string[] = [], n: Partial<WiadomoscMeta> = {}): WiadomoscMeta {
  return {
    id: `m${kiedy}`, kiedy, od: a(od), do: [...doTo, ...dw].map(a), doTo: doTo.map(a), dw: dw.map(a), odpowiedzDo: null, nadawcaDelegat: null,
    listaId: false, listaWypisu: false, bezAutoodpowiedzi: false, temat: 'Obecność', etykiety: [], masowa: false, fragment: '', ...n,
  }
}
const ocen = (ws: WiadomoscMeta[], pop = NIC, od = 0, zespol = ZESPOL) => ocenPrzekazanie(ws, kierunki(ws, NASZ), pop, zespol, NASZ, od)

const pytanie = wiad(STUDENT, 100, [NASZ])
const przekazanie = wiad(NASZ, 200, [STUDENT], [ANNA])
const TRWA: StanPrzekazania = { przypisana: 'Anna', przypisanaZrodlo: 'auto', przekazanie: { osoba: 'Anna', od: 200 } }

describe('osobaAdresu', () => {
  it('adres i alias osoby; obcy adres null', () => {
    expect(osobaAdresu('Anna@samorzad.ue.wroc.pl', ZESPOL)).toBe('Anna')
    expect(osobaAdresu('dniadaptacyjne@samorzad.ue.wroc.pl', ZESPOL)).toBe('Anna')
    expect(osobaAdresu('x@samorzad.ue.wroc.pl', ZESPOL)).toBeNull()
  })
})

describe('ocenPrzekazanie', () => {
  it('nasza odpowiedź z Anną w DW przekazuje sprawę Annie', () => {
    expect(ocen([pytanie, przekazanie])).toEqual({ ...TRWA, zakonczone: false })
  })

  it('odpowiedź Anny kończy przekazanie', () => {
    const r = ocen([pytanie, przekazanie, wiad(ANNA, 300, [STUDENT], [NASZ])], TRWA, 2)
    expect(r.przekazanie).toBeNull()
    expect(r.zakonczone).toBe(true)
    expect(r.przypisana).toBe('Anna')
  })

  it('odpowiedź Anny z konta kontakt@ jako delegat (Sender) kończy przekazanie', () => {
    const r = ocen([pytanie, przekazanie, wiad(NASZ, 300, [STUDENT], [], { nadawcaDelegat: a(ANNA) })], TRWA, 2)
    expect(r.przekazanie).toBeNull()
    expect(r.zakonczone).toBe(true)
  })

  it('nasza wiadomość z kontakt@ bez Anny nie kończy przekazania', () => {
    const r = ocen([pytanie, przekazanie, wiad(NASZ, 300, [STUDENT])], TRWA, 2)
    expect(r).toEqual({ ...TRWA, zakonczone: false })
  })

  it('nowa wiadomość studenta w trakcie przekazania nie kończy przekazania', () => {
    expect(ocen([pytanie, przekazanie, wiad(STUDENT, 300, [NASZ])], TRWA, 2)).toEqual({ ...TRWA, zakonczone: false })
  })

  it('ręczne przypisanie zostaje, przekazanie i tak się zapisuje', () => {
    const r = ocen([pytanie, przekazanie], { przypisana: 'Bartek', przypisanaZrodlo: 'reczne', przekazanie: null })
    expect(r.przypisana).toBe('Bartek')
    expect(r.przypisanaZrodlo).toBe('reczne')
    expect(r.przekazanie).toEqual({ osoba: 'Anna', od: 200 })
  })

  it('ręcznie wyczyszczone przypisanie blokuje automat', () => {
    const r = ocen([pytanie, przekazanie], { przypisana: null, przypisanaZrodlo: 'reczne', przekazanie: null })
    expect(r.przypisana).toBeNull()
    expect(r.przypisanaZrodlo).toBe('reczne')
  })

  it('osoba usunięta z Zespołu: przypisanie auto znika, ręczne zostaje', () => {
    const bezAnny = ZESPOL.filter((o) => o.imie !== 'Anna')
    expect(ocen([pytanie], TRWA, 1, bezAnny)).toEqual({ ...NIC, zakonczone: false })
    const reczne = ocen([pytanie], { przypisana: 'Anna', przypisanaZrodlo: 'reczne', przekazanie: null }, 1, bezAnny)
    expect(reczne.przypisana).toBe('Anna')
    expect(reczne.przypisanaZrodlo).toBe('reczne')
  })

  it('adres z Zespołu w DW wiadomości od studenta nie przekazuje sprawy', () => {
    expect(ocen([wiad(STUDENT, 100, [NASZ], [ANNA])])).toEqual({ ...NIC, zakonczone: false })
  })

  it('alias dniadaptacyjne@ przypięty do Anny działa jak jej adres', () => {
    const r = ocen([pytanie, wiad(NASZ, 200, [STUDENT], ['dniadaptacyjne@samorzad.ue.wroc.pl'])])
    expect(r.przekazanie).toEqual({ osoba: 'Anna', od: 200 })
  })

  it('Anna odpowiada i dodaje Bartka - przekazanie przechodzi na Bartka', () => {
    const r = ocen([pytanie, przekazanie, wiad(ANNA, 300, [STUDENT], [NASZ, 'bartek@samorzad.ue.wroc.pl'])], TRWA, 2)
    expect(r.przekazanie).toEqual({ osoba: 'Bartek', od: 300 })
    expect(r.przypisana).toBe('Bartek')
  })
})

describe('stanZPrzekazaniem', () => {
  const ocena: StanSprawy = { status: 'czeka-na-nich', oczekujeOd: null, nowa: true }
  const odNowa = vi.fn((): StanSprawy => ({ status: 'do-odpowiedzi', oczekujeOd: 5, nowa: true }))

  it('trwające przekazanie - w toku z zachowanym znacznikiem nowa', () => {
    expect(stanZPrzekazaniem(ocena, { przekazanie: { osoba: 'Anna', od: 1 }, zakonczone: false }, odNowa)).toEqual({
      status: 'w-toku', oczekujeOd: null, nowa: true,
    })
  })

  it('zakończone przekazanie - status liczony od nowa z całego wątku', () => {
    expect(stanZPrzekazaniem(ocena, { przekazanie: null, zakonczone: true }, odNowa)).toEqual({ status: 'do-odpowiedzi', oczekujeOd: 5, nowa: true })
  })

  it('bez przekazania - ocena automatu bez zmian', () => {
    expect(stanZPrzekazaniem(ocena, { przekazanie: null, zakonczone: false }, odNowa)).toBe(ocena)
  })
})
