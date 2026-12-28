import { czyFormularz } from './formularz'
import { AUTOMATY, kierunki } from './statusy'
import type { Kategoria, ListyKlasyfikacji, Sprawa, WatekZGmaila, WiadomoscMeta } from './typy'

export interface Klasyfikacja {
  kategoria: Kategoria
  /** Identyfikator reguły ze spec Skrzynki 4 §8.2 (`6-studenci`). */
  regula: string
  priorytet: 'wysoki' | null
  formularzBezAdresu: boolean
}

const UCZELNIA = 'ue.wroc.pl'
const STUDENCI = 'student.ue.wroc.pl'
const ZWROTY = ['mailer-daemon', 'postmaster']
const SYSTEMY = ['systemy-ci', 'systemy-kody', 'systemy-google'] as const
/** Automat także wtedy, gdy „noreply” stoi w środku nazwy (`sc-noreply@google.com`). */
const automat = (email: string) => AUTOMATY.test(email) || /(^|[._-])no-?reply([._+-].*)?@/i.test(email)

/** Małe litery bez polskich znaków - reguły porównują teksty bez względu na ogonki. */
export function bezOgonkow(s: string): string {
  return s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '')
}

const zawiera = (tekst: string, slowa: string[]) => {
  const t = bezOgonkow(tekst)
  return slowa.some((s) => s.trim() !== '' && t.includes(bezOgonkow(s.trim())))
}
/** Prośba o rozesłanie czegoś - także płatnego wydarzenia koła, więc wygrywa z oznakami reklamy. */
const PROSBA = /udostepni|rozpowszech|rozpropag|opublikow|publikacj|przekazani[ea]|ankiet|survey|share (this|our|the)|promote our/
/** Oznaki handlowego maila bez nagłówków listy mailingowej - rozsyłanego jak zwykła wiadomość. */
const REKLAMA =
  /webinar|\brabat|cennik|oferta handlowa|w imieniu firmy|nasz(a|ej) firm|nasz(e|ych) uslug|zapraszamy do zakupu|wypisz sie|zwieksz(y|yc)? sprzedaz|pozycjonowani|\bseo\b|backlink|guest post|sponsored (post|article)|your website|our services|free (demo|quote)|unsubscribe/
export const czyProsba = (tekst: string) => PROSBA.test(bezOgonkow(tekst))
export const czyReklama = (tekst: string) => REKLAMA.test(bezOgonkow(tekst)) && !czyProsba(tekst)
const domenaAdresu = (email: string) => email.slice(email.lastIndexOf('@') + 1).toLowerCase()

const wynik = (kategoria: Kategoria, regula: string, n: Partial<Klasyfikacja> = {}): Klasyfikacja => ({
  kategoria, regula, priorytet: null, formularzBezAdresu: false, ...n,
})

/**
 * Reguły spec §8.2 na pierwszej wiadomości drugiej strony. Kolejność
 * sprawdzania różni się od numeracji: formularz idzie przed wątkiem
 * wewnętrznym (przychodzi od kontakt@), a uczelnia przed systemami
 * i newsletterami - reguła masowa nie może schować pracownika uczelni.
 */
export function klasyfikuj(w: WatekZGmaila, k: { nasz: string; listy: ListyKlasyfikacji }): Klasyfikacja {
  const nasz = k.nasz.toLowerCase()
  const naszaDomena = domenaAdresu(nasz)
  const ws = w.wiadomosci
  const kier = kierunki(ws, nasz, k.listy.prefiksyFormularza)
  const i = kier.indexOf('oni')
  if (i < 0) return wynik('wewnetrzna', '1-wewnetrzna')
  const m: WiadomoscMeta = ws[i]

  if (czyFormularz(m, k.listy.prefiksyFormularza, nasz)) return wynik('studenci', '2-formularz', { formularzBezAdresu: !m.odpowiedzDo })
  if (ws.every((x) => domenaAdresu(x.od?.email ?? '') === naszaDomena)) return wynik('wewnetrzna', '1-wewnetrzna')

  const email = (m.od?.email ?? '').toLowerCase()
  const domena = domenaAdresu(email)
  if (ZWROTY.includes(email.split('@')[0])) return wynik('blad-doreczenia', '3-zwrot')
  if (domena === UCZELNIA) {
    return wynik('uczelnia', '7-uczelnia', { priorytet: m.doTo.some((x) => x.email === nasz) ? 'wysoki' : null })
  }

  for (const s of SYSTEMY) {
    const pasuje = k.listy.nadawcy[s].some((n) => n.trim() !== '' && email.includes(n.trim().toLowerCase()))
    if (pasuje && (s !== 'systemy-google' || automat(email))) return wynik(s, '4-systemy')
  }
  if (zawiera(m.temat, k.listy.slowaKodow)) return wynik('systemy-kody', '4-systemy')

  // Tylko nagłówki z reguły 5 - nie cała flaga `masowa`: autoodpowiedź (Auto-Submitted) to nie newsletter, a E3 zdejmuje newsletterom INBOX.
  if (m.listaWypisu || m.listaId || m.etykiety.includes('CATEGORY_PROMOTIONS')) return wynik('newsletter', '5-newsletter')
  if (domena === STUDENCI) return wynik('studenci', '6-studenci')
  if (czyReklama(`${m.temat} ${m.fragment}`)) return wynik('oferta', '9-reklama')
  if (zawiera(`${m.temat} ${m.fragment}`, k.listy.slowaPromocji)) return wynik('promocja', '8-promocja')

  const obcy = new Set([...m.doTo, ...m.dw].map((x) => x.email).filter((e) => domenaAdresu(e) !== naszaDomena))
  if (zawiera(`${m.temat} ${m.fragment}`, k.listy.slowaOferty) || obcy.size >= k.listy.progAdresatow) return wynik('oferta', '9-oferta')
  return wynik('nieokreslona', '10-reszta')
}

/** Ręczne etykiety wątku (ID) na kategorie - po nazwach z `labels.list` i z Ustawień. */
export function kategorieZEtykiet(etykietyId: string[], nazwy: Map<string, string>, etykiety: ListyKlasyfikacji['etykiety']): Kategoria[] {
  // Pusta nazwa (kategoria bez etykiety) nie może dopasować etykiety, której nazwy nie znamy.
  const poNazwie = new Map(Object.entries(etykiety).filter(([, nazwa]) => nazwa).map(([kat, nazwa]) => [nazwa, kat as Kategoria]))
  const wynik = etykietyId.flatMap((id) => {
    const kat = poNazwie.get(nazwy.get(id) ?? '')
    return kat ? [kat] : []
  })
  return [...new Set(wynik)]
}

/** Spec §8.5: zgodność kategorii systemu z ręcznymi etykietami. Wątki bez etykiety kategorii nie wchodzą do porównania. */
export function zgodnosc(sprawy: Sprawa[]): {
  zgodne: number
  razem: number
  rozbieznosci: { id: string; temat: string; system: Kategoria; gmail: Kategoria[] }[]
} {
  const porownywane = sprawy.filter((s) => s.kategorieWGmailu.length > 0)
  const rozbieznosci = porownywane
    .filter((s) => !s.kategorieWGmailu.includes(s.kategoria))
    .map((s) => ({ id: s.id, temat: s.temat, system: s.kategoria, gmail: s.kategorieWGmailu }))
  return { zgodne: porownywane.length - rozbieznosci.length, razem: porownywane.length, rozbieznosci }
}
