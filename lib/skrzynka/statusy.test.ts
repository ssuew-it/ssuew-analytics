import { describe, it, expect } from 'vitest'
import { ocenSprawe, poTerminie, progAlarmu, ARCHIWUM_MS } from '@/lib/skrzynka/statusy'
import type { Status, WatekZGmaila, WiadomoscMeta } from '@/lib/skrzynka/typy'

const NASZ = 'kontakt@samorzad.ue.wroc.pl'
const TERAZ = Date.UTC(2026, 9, 14, 10)

function m(kto: 'my' | 'oni', kiedy: number, extra: Partial<WiadomoscMeta> = {}): WiadomoscMeta {
  const od = kto === 'my' ? { email: NASZ, imie: 'Samorząd' } : { email: 'anna@firma.pl', imie: 'Anna' }
  return { id: `m${kiedy}`, kiedy, od, do: [], doTo: [], dw: [], odpowiedzDo: null, nadawcaDelegat: null, listaId: false, listaWypisu: false, bezAutoodpowiedzi: false, temat: 'Współpraca', etykiety: ['INBOX'], masowa: false, fragment: '', ...extra }
}
const w = (...wiadomosci: WiadomoscMeta[]): WatekZGmaila => ({ id: 't1', wiadomosci })
const k = { nasz: NASZ, pomijana: false, teraz: TERAZ, import: false }

/** Wiadomość od dowolnego adresu - zespół odpowiada też ze swoich skrzynek i aliasów domeny samorządu. */
const od = (email: string, kiedy: number, extra: Partial<WiadomoscMeta> = {}): WiadomoscMeta => ({ ...m('oni', kiedy, extra), od: { email, imie: '' } })
const ZESPOL = 'dni.adaptacyjne@samorzad.ue.wroc.pl'

describe('ocenSprawe - odpowiedzi zespołu z innych adresów samorządu', () => {
  it('odpowiedź z aliasu albo skrzynki członka zespołu liczy się jako nasza', () => {
    expect(ocenSprawe(null, w(m('oni', 100), od(ZESPOL, 200)), k).status).toBe('czeka-na-nich')
    expect(ocenSprawe(null, w(m('oni', 100), od('Kuba.Nowak@Samorzad.UE.Wroc.pl', 200)), k).status).toBe('czeka-na-nich')
  })

  it('członek zespołu pisze do kontakt@ - czeka na odpowiedź; odpowiedź innego członka jest nasza', () => {
    const jan = 'jan.dobrosz@samorzad.ue.wroc.pl'
    expect(ocenSprawe(null, w(od(jan, 100)), k)).toEqual({ status: 'do-odpowiedzi', oczekujeOd: 100, nowa: true })
    expect(ocenSprawe(null, w(od(jan, 100), od(ZESPOL, 200)), k).status).toBe('czeka-na-nich')
    expect(ocenSprawe(null, w(od(jan, 100), od(ZESPOL, 200), od(jan, 300)), k).oczekujeOd).toBe(300)
  })

  it('wątek z kimś z zewnątrz zaczęty przez członka zespołu - jego odpowiedź też jest nasza', () => {
    const czlonek = 'ania@samorzad.ue.wroc.pl'
    expect(ocenSprawe(null, w(od(czlonek, 100), m('oni', 200)), k).status).toBe('do-odpowiedzi')
    expect(ocenSprawe(null, w(od(czlonek, 100), m('oni', 200), od(czlonek, 300)), k).status).toBe('czeka-na-nich')
  })

  it('w trakcie: odpowiedź zespołu w Do odpowiedzi - Czeka na nich', () => {
    const pop = { status: 'do-odpowiedzi' as Status, oczekujeOd: 100, nowa: true, ostatniaKiedy: 100 }
    expect(ocenSprawe(pop, w(m('oni', 100), od(ZESPOL, 200)), k)).toEqual({ status: 'czeka-na-nich', oczekujeOd: null, nowa: false })
  })

  it('domena podobna do naszej nie jest nasza', () => {
    expect(ocenSprawe(null, w(m('oni', 100), od('ktos@nie-samorzad.ue.wroc.pl', 200)), k).status).toBe('do-odpowiedzi')
    expect(ocenSprawe(null, w(m('oni', 100), od('ktos@ue.wroc.pl', 200)), k).status).toBe('do-odpowiedzi')
  })
})

describe('ocenSprawe - formularz', () => {
  const PREF = ['[Formularz kontaktowy]', '[Kaizen]']
  const formularz = (kiedy: number) => m('my', kiedy, { temat: '[Formularz kontaktowy] Pytanie', doTo: [{ email: NASZ, imie: '' }] })

  it('zgłoszenie z formularza czeka na odpowiedź', () => {
    const s = ocenSprawe(null, w(formularz(TERAZ - 1000)), { ...k, prefiksyFormularza: PREF })
    expect(s.status).toBe('do-odpowiedzi')
    expect(s.oczekujeOd).toBe(TERAZ - 1000)
  })

  it('formularz, potem nasza odpowiedź - czeka na nich', () => {
    const odp = m('my', TERAZ - 500, { temat: 'Re: [Formularz kontaktowy] Pytanie' })
    expect(ocenSprawe(null, w(formularz(TERAZ - 1000), odp), { ...k, prefiksyFormularza: PREF }).status).toBe('czeka-na-nich')
  })

  it('bez prefiksów formularz od kontakt@ jak dawniej jest nasz', () => {
    expect(ocenSprawe(null, w(formularz(TERAZ - 1000)), k).status).toBe('czeka-na-nich')
  })
})

describe('ocenSprawe - automaty', () => {
  it('noreply, powiadomienia i kody systemowe - Do przejrzenia', () => {
    for (const adres of ['nie-odpowiadaj@kurierbtl.pl', 'noreply@firma.pl', 'no-reply@x.pl', 'notifications@vercel.com', 'system@vercel.com', 'mailer-daemon@googlemail.com', 'do-not-reply@bank.pl', 'powiadomienia@usos.pl']) {
      expect(ocenSprawe(null, w(od(adres, 100)), k).status, adres).toBe('do-przejrzenia')
    }
    expect(ocenSprawe(null, w(od('systemy.finansowe@firma.pl', 100)), k).status).toBe('do-odpowiedzi')
  })
})

describe('ocenSprawe - nowy wątek', () => {
  it('ich mail - Do odpowiedzi od tej chwili', () => {
    expect(ocenSprawe(null, w(m('oni', 100)), k)).toEqual({ status: 'do-odpowiedzi', oczekujeOd: 100, nowa: true })
  })

  it('ostatnie słowo nasze - Czeka na nich', () => {
    expect(ocenSprawe(null, w(m('oni', 100), m('my', 200)), k)).toEqual({ status: 'czeka-na-nich', oczekujeOd: null, nowa: false })
    expect(ocenSprawe(null, w(m('my', 100)), k).status).toBe('czeka-na-nich')
  })

  it('czekanie liczone od pierwszego ich maila po naszej odpowiedzi', () => {
    expect(ocenSprawe(null, w(m('oni', 100), m('my', 200), m('oni', 300), m('oni', 400)), k).oczekujeOd).toBe(300)
  })

  it('kategoria Gmaila albo nagłówek listy - Do przejrzenia', () => {
    expect(ocenSprawe(null, w(m('oni', 100, { etykiety: ['INBOX', 'CATEGORY_PROMOTIONS'] })), k).status).toBe('do-przejrzenia')
    expect(ocenSprawe(null, w(m('oni', 100, { masowa: true })), k)).toEqual({ status: 'do-przejrzenia', oczekujeOd: null, nowa: true })
  })

  it('bezPrzegladu: masowy początek nie daje Do przejrzenia - status z rozmowy', () => {
    const masowy = (...ws: WiadomoscMeta[]) => w(m('oni', 100, { masowa: true }), ...ws)
    expect(ocenSprawe(null, masowy(m('my', 200)), { ...k, bezPrzegladu: true }).status).toBe('czeka-na-nich')
    expect(ocenSprawe(null, masowy(), { ...k, bezPrzegladu: true })).toEqual({ status: 'do-odpowiedzi', oczekujeOd: 100, nowa: true })
    expect(ocenSprawe(null, masowy(m('my', 200)), { ...k, bezPrzegladu: true, pomijana: true }).status).toBe('pominieta')
  })

  it('pomijany nadawca - Pominięta, nawet gdy to reklama', () => {
    expect(ocenSprawe(null, w(m('oni', 100, { masowa: true })), { ...k, pomijana: true }).status).toBe('pominieta')
  })

  it('import: ostatnia wiadomość starsza niż 30 dni - Załatwiona', () => {
    const stary = TERAZ - ARCHIWUM_MS - 1
    expect(ocenSprawe(null, w(m('oni', stary)), { ...k, import: true })).toEqual({ status: 'zalatwiona', oczekujeOd: null, nowa: false })
    expect(ocenSprawe(null, w(m('oni', stary)), k).status).toBe('do-odpowiedzi')
  })
})

describe('ocenSprawe - znana sprawa', () => {
  const pop = (status: Status, oczekujeOd: number | null = null) => ({ status, oczekujeOd, nowa: false, ostatniaKiedy: 100 })

  it('bez nowych wiadomości - bez zmian', () => {
    expect(ocenSprawe(pop('w-toku'), w(m('oni', 100)), k)).toEqual({ status: 'w-toku', oczekujeOd: null, nowa: false })
  })

  it('ich mail w Czeka na nich i w Załatwionej - Do odpowiedzi', () => {
    expect(ocenSprawe(pop('czeka-na-nich'), w(m('my', 100), m('oni', 300)), k)).toEqual({ status: 'do-odpowiedzi', oczekujeOd: 300, nowa: true })
    expect(ocenSprawe(pop('zalatwiona'), w(m('my', 100), m('oni', 300)), k).status).toBe('do-odpowiedzi')
  })

  it('ich mail w W toku, Pominiętej i Do przejrzenia - status zostaje, znacznik nowej wiadomości', () => {
    for (const s of ['w-toku', 'pominieta', 'do-przejrzenia'] as const) {
      expect(ocenSprawe(pop(s), w(m('oni', 100), m('oni', 300)), k)).toEqual({ status: s, oczekujeOd: null, nowa: true })
    }
  })

  it('nasz mail w Do odpowiedzi - Czeka na nich; w W toku i Załatwionej bez zmian', () => {
    expect(ocenSprawe(pop('do-odpowiedzi', 100), w(m('oni', 100), m('my', 300)), k)).toEqual({ status: 'czeka-na-nich', oczekujeOd: null, nowa: false })
    expect(ocenSprawe(pop('w-toku'), w(m('oni', 100), m('my', 300)), k).status).toBe('w-toku')
    expect(ocenSprawe(pop('zalatwiona'), w(m('oni', 100), m('my', 300)), k).status).toBe('zalatwiona')
  })

  it('kolejny ich mail w Do odpowiedzi - czekanie liczone od pierwszego', () => {
    expect(ocenSprawe(pop('do-odpowiedzi', 100), w(m('oni', 100), m('oni', 300)), k)).toEqual({ status: 'do-odpowiedzi', oczekujeOd: 100, nowa: true })
  })

  it('nowe: najpierw nasz, potem ich - liczy się ostatnie słowo', () => {
    expect(ocenSprawe(pop('czeka-na-nich'), w(m('my', 100), m('my', 200), m('oni', 300)), k).status).toBe('do-odpowiedzi')
    expect(ocenSprawe(pop('czeka-na-nich'), w(m('my', 100), m('oni', 200), m('my', 300)), k).status).toBe('czeka-na-nich')
  })
})

describe('alarm 3 dni roboczych', () => {
  // Wtorek 20.10.2026, 10:00 w Warszawie (UTC+2).
  const wtorek = Date.UTC(2026, 9, 20, 8)

  it('próg to północ czwartego dnia roboczego wstecz (czwartek 15.10)', () => {
    expect(progAlarmu(wtorek)).toBe(Date.UTC(2026, 9, 14, 22))
  })

  it('pt → wt to 2 dni robocze - jeszcze nie; środa - już tak; czwartek rano - jeszcze nie', () => {
    expect(poTerminie(Date.UTC(2026, 9, 16, 7), wtorek)).toBe(false)
    expect(poTerminie(Date.UTC(2026, 9, 14, 13), wtorek)).toBe(true)
    expect(poTerminie(Date.UTC(2026, 9, 15, 6), wtorek)).toBe(false)
    expect(poTerminie(null, wtorek)).toBe(false)
  })
})
