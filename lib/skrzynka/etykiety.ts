import { domena } from './kontakty'
import type { EtykietaStanu, Kategoria, ListyKlasyfikacji, Sprawa, StanWGmailu, Status, WatekZGmaila } from './typy'

/** Etykiety stanu w Gmailu - rozwiązywane po nazwie, nigdy po ID. `CZEKAMY` D.E.C.K. zakłada sam przy pierwszym użyciu. */
export const ETYKIETY_STANU: Record<EtykietaStanu, string> = {
  'do-odpowiedzi': 'DO ODPOWIEDZI',
  czekamy: 'CZEKAMY',
  zrobione: 'ZROBIONE',
}
/** Sprawy kadrowe i dyscyplinarne poprzedniego zarządu: model ich nie czyta, a D.E.C.K. nie zmienia im etykiet. */
export const ETYKIETA_CHRONIONA = 'Archiwum/Zarząd 2022-23'

/** Automaty, które po włączeniu etykiet znikają z Odebranych. Bez zwrotów i poczty wewnętrznej - te ma zobaczyć człowiek. */
const KATEGORIE_DO_POMINIECIA: Kategoria[] = ['systemy-ci', 'systemy-kody', 'systemy-google', 'newsletter']
const STANY = Object.keys(ETYKIETY_STANU) as EtykietaStanu[]

export function etykietaStanu(s: Status): EtykietaStanu | null {
  if (s === 'do-odpowiedzi' || s === 'w-toku') return 'do-odpowiedzi'
  if (s === 'czeka-na-nich') return 'czekamy'
  return s === 'zalatwiona' ? 'zrobione' : null
}

const wOdebranych = (s: Status) => s === 'do-odpowiedzi' || s === 'w-toku' || s === 'do-przejrzenia'
/** Dwa statusy wyglądają w Gmailu tak samo - `w-toku` i `do-odpowiedzi`. */
export const takSamoWGmailu = (a: Status, b: Status) => etykietaStanu(a) === etykietaStanu(b) && wOdebranych(a) === wOdebranych(b)

/** `@ue.wroc.pl` nigdy nie znika przez regułę masową (anty-cel projektu). */
export function doPominieciaZReguly(kategoria: Kategoria, kontakt: string | null): boolean {
  return KATEGORIE_DO_POMINIECIA.includes(kategoria) && (!kontakt || domena(kontakt) !== 'ue.wroc.pl')
}

export function czyChroniony(etykietyId: string[], nazwy: Map<string, string>): boolean {
  return etykietyId.some((id) => {
    const n = nazwy.get(id)
    return n === ETYKIETA_CHRONIONA || n?.startsWith(`${ETYKIETA_CHRONIONA}/`)
  })
}

export interface OdczytEtykiet {
  stany: EtykietaStanu[]
  kategorie: Kategoria[]
  inbox: boolean
  chroniony: boolean
  /** Etykiety stanu na ostatniej wiadomości: nowa wiadomość ich nie dziedziczy, więc nadano je już po niej. */
  stanyNaOstatniej: EtykietaStanu[]
}

export function odczytajEtykiety(w: WatekZGmaila, nazwy: Map<string, string>, etykiety: ListyKlasyfikacji['etykiety']): OdczytEtykiet {
  const stany = (ids: string[]) => STANY.filter((s) => ids.some((id) => nazwy.get(id) === ETYKIETY_STANU[s]))
  const wszystkie = w.wiadomosci.flatMap((m) => m.etykiety)
  const nazwane = new Set(wszystkie.map((id) => nazwy.get(id)))
  return {
    stany: stany(wszystkie),
    kategorie: (Object.keys(etykiety) as Kategoria[]).filter((k) => etykiety[k] && nazwane.has(etykiety[k])),
    inbox: wszystkie.includes('INBOX'),
    chroniony: czyChroniony(wszystkie, nazwy),
    stanyNaOstatniej: stany(w.wiadomosci.at(-1)?.etykiety ?? []),
  }
}

const STATUS_Z_ETYKIETY: Record<EtykietaStanu, Status> = { 'do-odpowiedzi': 'do-odpowiedzi', czekamy: 'czeka-na-nich', zrobione: 'zalatwiona' }
/** Gdy ktoś doda kilka naraz, wygrywa ta, która więcej mówi o zakończeniu. */
const KOLEJNOSC: EtykietaStanu[] = ['zrobione', 'czekamy', 'do-odpowiedzi']

export interface DecyzjaCzlowieka {
  status: Status | null
  kategoria: Kategoria | null
  /** Etykieta młodsza niż ostatnia wiadomość - automat statusów już jej nie poprawia. */
  poOstatniej: boolean
}

/**
 * Co człowiek zmienił w Gmailu od czasu, gdy D.E.C.K. ostatnio go widział
 * (`sprawa.gmail`). Porównanie ze stanem, a nie ze zdarzeniem: własny zapis
 * wraca z historii Gmaila jako ten sam stan i nic nie znaczy - stąd brak echa.
 * Etykieta zgodna z obecnym statusem to też nie zmiana.
 */
export function decyzjaCzlowieka(s: Pick<Sprawa, 'status' | 'kategoria' | 'kategoriaReczna' | 'gmail'>, o: OdczytEtykiet): DecyzjaCzlowieka {
  const znane = s.gmail ?? null
  let status: Status | null = null
  let poOstatniej = false
  let kategoria: Kategoria | null = null
  if (znane) {
    const dodana = KOLEJNOSC.find((x) => o.stany.includes(x) && !znane.stany.includes(x))
    if (dodana) {
      status = STATUS_Z_ETYKIETY[dodana]
      poOstatniej = o.stanyNaOstatniej.includes(dodana)
    } else if (znane.stany.length && !o.stany.length) {
      // Zdjęte „DO ODPOWIEDZI” to „nie trzeba już odpisywać”, zdjęte pozostałe - powrót do kolejki.
      status = znane.stany.includes('do-odpowiedzi') ? 'zalatwiona' : 'do-odpowiedzi'
    }
    const nowe = o.kategorie.filter((k) => !znane.kategorie.includes(k))
    if (nowe.length === 1) kategoria = nowe[0]
  } else {
    // Pierwsze spotkanie: panel zna odpowiedzi lepiej niż stare etykiety, więc wygrywa - poza „ZROBIONE” po ostatniej wiadomości.
    if (o.stanyNaOstatniej.includes('zrobione')) {
      status = 'zalatwiona'
      poOstatniej = true
    }
    if (o.kategorie.length === 1 && !s.kategoriaReczna) kategoria = o.kategorie[0]
  }
  if (status && etykietaStanu(status) === etykietaStanu(s.status)) status = null
  if (kategoria === s.kategoria) kategoria = null
  return { status, kategoria, poOstatniej: status !== null && poOstatniej }
}

export interface PlanEtykiet {
  dodaj: string[]
  zdejmij: string[]
  inbox: 'dodaj' | 'zdejmij' | null
}

const pusty = (): PlanEtykiet => ({ dodaj: [], zdejmij: [], inbox: null })
export const czyPusty = (p: PlanEtykiet) => !p.dodaj.length && !p.zdejmij.length && !p.inbox

/**
 * Co zmienić w Gmailu, żeby pokazywał to samo co panel (projekt §9, E3).
 * INBOX rusza tylko przy zmianie stanu albo nowej wiadomości - ręcznego
 * zarchiwizowania wątku nie cofamy.
 */
export function planEtykiet(
  s: Pick<Sprawa, 'status' | 'kategoria' | 'kategoriaReczna' | 'gmail'>,
  o: OdczytEtykiet,
  nazwy: ListyKlasyfikacji['etykiety'],
  k: { nowaWiadomosc: boolean } = { nowaWiadomosc: false },
): PlanEtykiet {
  if (o.chroniony) return pusty()
  const cel = etykietaStanu(s.status)
  // Stare, dawno zarchiwizowane wątki bez etykiety stanu zostają, jak są - nie malujemy całego archiwum.
  if (!s.gmail && !wOdebranych(s.status) && !o.inbox && !o.stany.length) return pusty()

  const p = pusty()
  if (cel && !o.stany.includes(cel)) p.dodaj.push(ETYKIETY_STANU[cel])
  p.zdejmij.push(...o.stany.filter((x) => x !== cel).map((x) => ETYKIETY_STANU[x]))
  const nazwa = nazwy[s.kategoria]
  if (nazwa && !o.kategorie.includes(s.kategoria)) p.dodaj.push(nazwa)
  // Inne etykiety kategorii zdejmujemy tylko po decyzji człowieka; zgadywanie reguł nie kasuje ręcznej pracy.
  if (nazwa && s.kategoriaReczna) p.zdejmij.push(...o.kategorie.filter((x) => x !== s.kategoria && nazwy[x] !== nazwa).map((x) => nazwy[x]!))

  const przejscie = !s.gmail || !takSamoWGmailu(s.gmail.status, s.status)
  if (wOdebranych(s.status)) p.inbox = przejscie && !o.inbox ? 'dodaj' : null
  else p.inbox = (przejscie || k.nowaWiadomosc) && o.inbox ? 'zdejmij' : null
  return p
}

/** Stan Gmaila po wykonaniu planu - zapamiętany przy sprawie jako punkt odniesienia. */
export function stanPoPlanie(s: Pick<Sprawa, 'status'>, o: OdczytEtykiet, p: PlanEtykiet, nazwy: ListyKlasyfikacji['etykiety']): StanWGmailu {
  const jest = (nazwa: string | undefined, bylo: boolean) => !!nazwa && (p.dodaj.includes(nazwa) || (bylo && !p.zdejmij.includes(nazwa)))
  return {
    status: s.status,
    stany: STANY.filter((x) => jest(ETYKIETY_STANU[x], o.stany.includes(x))),
    kategorie: (Object.keys(nazwy) as Kategoria[]).filter((k) => jest(nazwy[k], o.kategorie.includes(k))),
  }
}

/** Sprawa zmieniona w panelu, której Gmail jeszcze nie pokazuje - np. po nieudanym zapisie. */
export function czyZalega(s: Sprawa, nazwy: ListyKlasyfikacji['etykiety']): boolean {
  if (!s.gmail) return false
  return !takSamoWGmailu(s.gmail.status, s.status) || (s.kategoriaReczna && !!nazwy[s.kategoria] && !s.gmail.kategorie.includes(s.kategoria))
}

/** Do dziennika i raportu: „dodaj „CZEKAMY”, zdejmij „DO ODPOWIEDZI”, zdejmij INBOX”. */
export function opisPlanu(p: PlanEtykiet): string {
  return [
    ...p.dodaj.map((n) => `dodaj „${n}”`),
    ...p.zdejmij.map((n) => `zdejmij „${n}”`),
    ...(p.inbox === 'dodaj' ? ['przywróć do Odebranych'] : p.inbox === 'zdejmij' ? ['zdejmij INBOX'] : []),
  ].join(', ')
}
