import { describe, it, expect } from 'vitest'
import { czyFormularz } from './formularz'
import { DOMYSLNA_KLASYFIKACJA } from './domyslne'
import { drugaStrona } from './kontakty'
import type { Adres, WiadomoscMeta } from './typy'

const NASZ = 'kontakt@samorzad.ue.wroc.pl'
const PREFIKSY = DOMYSLNA_KLASYFIKACJA.prefiksyFormularza

const wiad = (od: string, temat: string, n: Partial<WiadomoscMeta> = {}): WiadomoscMeta => ({
  id: 'm1', kiedy: 1, od: { email: od, imie: '' }, do: [{ email: NASZ, imie: '' }], doTo: [{ email: NASZ, imie: '' }], dw: [],
  odpowiedzDo: null, nadawcaDelegat: null, listaId: false, listaWypisu: false, bezAutoodpowiedzi: false, temat, etykiety: ['INBOX'], masowa: false, fragment: '', ...n,
})

describe('czyFormularz', () => {
  it('prefiks w temacie od kontakt@ - formularz', () => {
    expect(czyFormularz(wiad(NASZ, '[Formularz kontaktowy] Pytanie o legitymację'), PREFIKSY, NASZ)).toBe(true)
  })

  it('odpowiedź na formularz (Re:) nie jest formularzem', () => {
    expect(czyFormularz(wiad(NASZ, 'Re: [Formularz kontaktowy] Pytanie'), PREFIKSY, NASZ)).toBe(false)
  })

  it('prefiks od kogoś spoza domeny nie jest formularzem', () => {
    expect(czyFormularz(wiad('anna@firma.pl', '[Formularz kontaktowy] x'), PREFIKSY, NASZ)).toBe(false)
  })

  it('wielkość liter i spacje na brzegach nie mają znaczenia; inny adres domeny też', () => {
    expect(czyFormularz(wiad('formularz@samorzad.ue.wroc.pl', '  [kaizen] Nowa karteczka'), PREFIKSY, NASZ)).toBe(true)
  })
})

describe('drugaStrona formularza', () => {
  const student: Adres = { email: '202015@student.ue.wroc.pl', imie: 'Jan' }

  it('bierze Reply-To pierwszej wiadomości', () => {
    const w = { id: 't1', wiadomosci: [wiad(NASZ, '[Formularz kontaktowy] Pytanie', { odpowiedzDo: student })] }
    expect(drugaStrona(w, NASZ, PREFIKSY)).toEqual(student)
  })

  it('formularz bez Reply-To daje null i nie szuka dalej', () => {
    const w = { id: 't1', wiadomosci: [wiad(NASZ, '[Formularz kontaktowy] Pytanie', { do: [{ email: 'inny@x.pl', imie: '' }] })] }
    expect(drugaStrona(w, NASZ, PREFIKSY)).toBeNull()
  })

  it('bez prefiksów działa jak dawniej', () => {
    const w = { id: 't1', wiadomosci: [wiad('anna@firma.pl', 'Sponsoring')] }
    expect(drugaStrona(w, NASZ)).toEqual({ email: 'anna@firma.pl', imie: '' })
  })
})
