import type { DocumentData } from 'firebase-admin/firestore'
import { dzialaniaRef, kontaktyRef, organizacjeRef, skrzynkaLicznikRef, skrzynkaStanRef, skrzynkaUstawieniaRef, sprawyRef, ustawieniaRef, zwrotkiRef } from '@/lib/firebase/admin'
import { naSklad } from '@/lib/planer/stan'
import { dzisWarszawa, polnocWarszawa } from '@/lib/czas'
import { przesunDate } from '@/lib/planer/trwanie'
import { stopkaZKodu } from './html'
import { progAlarmu } from './statusy'
import { DNI_MIEDZY_ZWROTKAMI } from './zwrotka'
import type { SprawaDoLiczb } from './statystyki'
import { TRESCI_ZWROTKI, WERSJA_DANYCH, WERSJA_KLUCZY, type TrescZwrotki } from './typy'
import { DOMYSLNA_KLASYFIKACJA, DOMYSLNA_ZWROTKA, DOMYSLNE_PRZELACZNIKI } from './domyslne'
import {
  KATEGORIE, STATUSY, TYPY_ORGANIZACJI, type Dzialanie, type Kategoria, type StronaDzialan, type ListyKlasyfikacji, type OsobaZespolu, type Przelaczniki, type KartaKontaktu, type KartaOrganizacji, type Kontakt, type LicznikiSkrzynki, type Organizacja,
  type ObrazSkrzynki, type PostepImportu, type Sprawa, type Status, type StronaKontaktow, type StronaSpraw, type TypOrganizacji,
  type EtykietaStanu, type StanWGmailu, type UstawieniaSkrzynki, type UstawieniaZwrotki,
} from './typy'

export const DZIERZAWA_MS = 60_000
/** Limit partii Firestore to 500 zapisów - zostawiamy zapas. */
const PARTIA = 400
export { WERSJA_DANYCH, WERSJA_KLUCZY }
export const NA_STRONE = 50
const MAKS_DO_ODPOWIEDZI = 300
/** Znak większy niż każdy w kluczu - górna granica zakresu jednego statusu. */
const KONIEC = '\uf8ff'

/**
 * Klucz listy: status, czas ostatniej wiadomości (15 cyfr) i id w jednym
 * polu. Zakres po tym polu z sortowaniem po nim samym nie wymaga indeksu
 * złożonego - a do konsoli projektu Firebase nie ma dostępu.
 */
export function kluczListy(s: Pick<Sprawa, 'id' | 'status'> & { ostatnia: { kiedy: number } }): string {
  return `${s.status}|${String(Math.max(0, Math.floor(s.ostatnia.kiedy))).padStart(15, '0')}|${s.id}`
}

/** Dokument sprawy do zapisu: bez `id` (to identyfikator dokumentu), z kluczem listy. */
function doZapisu({ id, ...s }: Sprawa): DocumentData {
  return { ...s, klucz: kluczListy({ id, ...s }) }
}

export interface StanSkrzynki {
  email: string
  /** Refresh token zaszyfrowany `szyfr.ts`. */
  token: string
  historyId: string | null
  watchWygasa: number | null
  ostatniaSynchronizacja: number | null
  dzierzawaDo: number
  doPowtorki: boolean
  polaczona: boolean
  /** Token obejmuje też `calendar.events` - Planer może wysyłać do Kalendarza Samorządowicza. */
  kalendarz?: boolean
  /** Token obejmuje też `drive.file` - Dziennik zapisuje kopie na Dysku kontakt@. */
  dysk?: boolean
  /** Token obejmuje też `gmail.modify` - wolno zmieniać etykiety i tworzyć szkice. */
  zmiany?: boolean
  /** Kiedy ostatnio zabrakło dziennego limitu zwrotek - pozycja na liście „Na dziś”. */
  limitZwrotek?: number | null
  import: PostepImportu
  /** 1 - sprawy bez pola `klucz` (przed częścią 2a); 2 - klucze uzupełnione. */
  wersjaDanych: number
  /** Przeliczenie do wersji 4 idzie partiami: ostatni przeliczony wątek (id); `null` - nie trwa. */
  przeliczenieOd?: string | null
}

const liczba = (x: unknown) => Number(x) || 0

export async function czytajStan(): Promise<StanSkrzynki | null> {
  const d = (await skrzynkaStanRef().get()).data()
  if (!d || typeof d.token !== 'string') return null
  return {
    email: String(d.email ?? ''),
    token: d.token,
    historyId: typeof d.historyId === 'string' ? d.historyId : null,
    watchWygasa: liczba(d.watchWygasa) || null,
    ostatniaSynchronizacja: liczba(d.ostatniaSynchronizacja) || null,
    dzierzawaDo: liczba(d.dzierzawaDo),
    doPowtorki: d.doPowtorki === true,
    polaczona: d.polaczona === true,
    kalendarz: d.kalendarz === true,
    dysk: d.dysk === true,
    zmiany: d.zmiany === true,
    limitZwrotek: liczba(d.limitZwrotek) || null,
    wersjaDanych: liczba(d.wersjaDanych) || 1,
    przeliczenieOd: typeof d.przeliczenieOd === 'string' ? d.przeliczenieOd : null,
    import: {
      trwa: d.import?.trwa === true,
      zrobione: liczba(d.import?.zrobione),
      razem: liczba(d.import?.razem),
      strona: typeof d.import?.strona === 'string' ? d.import.strona : null,
    },
  }
}

export async function zapiszStan(zmiany: Partial<StanSkrzynki>): Promise<void> {
  await skrzynkaStanRef().set(zmiany, { merge: true })
}

/**
 * Jedna synchronizacja naraz. Gdy dzierżawa jest zajęta, zostawiamy
 * zgłoszenie `doPowtorki` - trwająca synchronizacja zrobi wtedy jeszcze
 * jedną rundę i nic z kilku powiadomień naraz nie zginie.
 */
export async function wezDzierzawe(teraz: number): Promise<boolean> {
  const ref = skrzynkaStanRef()
  return ref.firestore.runTransaction(async (t) => {
    const d = (await t.get(ref)).data()
    if (d && liczba(d.dzierzawaDo) > teraz) {
      t.update(ref, { doPowtorki: true })
      return false
    }
    t.set(ref, { dzierzawaDo: teraz + DZIERZAWA_MS, doPowtorki: false }, { merge: true })
    return true
  })
}

/** `true` - w trakcie przyszło zgłoszenie, dzierżawa przedłużona na kolejną rundę. */
export async function zwolnijDzierzawe(teraz: number): Promise<boolean> {
  const ref = skrzynkaStanRef()
  return ref.firestore.runTransaction(async (t) => {
    const d = (await t.get(ref)).data()
    if (d?.doPowtorki === true) {
      t.update(ref, { doPowtorki: false, dzierzawaDo: teraz + DZIERZAWA_MS })
      return true
    }
    t.update(ref, { dzierzawaDo: 0 })
    return false
  })
}

const naStatus = (x: unknown): Status => (STATUSY.includes(x as Status) ? (x as Status) : 'do-odpowiedzi')

function naSprawe(id: string, x: DocumentData): Sprawa {
  return {
    id,
    temat: String(x.temat ?? ''),
    status: naStatus(x.status),
    oczekujeOd: typeof x.oczekujeOd === 'number' ? x.oczekujeOd : null,
    nowa: x.nowa === true,
    kontakt: typeof x.kontakt === 'string' ? x.kontakt : null,
    organizacja: typeof x.organizacja === 'string' ? x.organizacja : null,
    ostatnia: {
      kiedy: liczba(x.ostatnia?.kiedy),
      kierunek: x.ostatnia?.kierunek === 'my' ? 'my' : 'oni',
      fragment: String(x.ostatnia?.fragment ?? ''),
    },
    wiadomosci: liczba(x.wiadomosci),
    przypisana: typeof x.przypisana === 'string' ? x.przypisana : null,
    kategoriaGmail: typeof x.kategoriaGmail === 'string' ? x.kategoriaGmail : null,
    zmieniono: liczba(x.zmieniono),
    kategoria: naKategorie(x.kategoria) ?? 'nieokreslona',
    regula: typeof x.regula === 'string' ? x.regula : null,
    kategoriaReczna: x.kategoriaReczna === true,
    priorytet: x.priorytet === 'wysoki' ? 'wysoki' : null,
    // Przypisania sprzed Skrzynki 4 zrobił człowiek w panelu - automat ich nie rusza.
    przypisanaZrodlo:
      x.przypisanaZrodlo === 'reczne' || x.przypisanaZrodlo === 'auto' ? x.przypisanaZrodlo : typeof x.przypisana === 'string' ? 'reczne' : null,
    przekazanie:
      x.przekazanie && typeof x.przekazanie.osoba === 'string' && typeof x.przekazanie.od === 'number'
        ? { osoba: x.przekazanie.osoba, od: x.przekazanie.od }
        : null,
    formularzBezAdresu: x.formularzBezAdresu === true,
    kategorieWGmailu: Array.isArray(x.kategorieWGmailu) ? x.kategorieWGmailu.flatMap((k: unknown) => naKategorie(k) ?? []) : [],
    gmail: naStanWGmailu(x.gmail),
    numer: typeof x.numer === 'string' ? x.numer : null,
    poczatek: typeof x.poczatek === 'number' ? x.poczatek : null,
    pierwszaOdpowiedz: typeof x.pierwszaOdpowiedz === 'number' ? x.pierwszaOdpowiedz : null,
  }
}

const STANY: EtykietaStanu[] = ['do-odpowiedzi', 'czekamy', 'zrobione']

function naStanWGmailu(x: unknown): StanWGmailu | null {
  const o = obiekt(x)
  if (!STATUSY.includes(o.status as Status) || !Array.isArray(o.stany) || !Array.isArray(o.kategorie)) return null
  return {
    status: o.status as Status,
    stany: STANY.filter((s) => (o.stany as unknown[]).includes(s)),
    kategorie: o.kategorie.flatMap((k) => naKategorie(k) ?? []),
  }
}

function naKategorie(x: unknown): Kategoria | null {
  return KATEGORIE.includes(x as Kategoria) ? (x as Kategoria) : null
}

export async function czytajSprawy(ids: string[]): Promise<Map<string, Sprawa>> {
  const wynik = new Map<string, Sprawa>()
  if (!ids.length) return wynik
  const kol = sprawyRef()
  const migawki = await kol.firestore.getAll(...ids.map((id) => kol.doc(id)))
  for (const m of migawki) {
    const d = m.data()
    if (m.exists && d) wynik.set(m.id, naSprawe(m.id, d))
  }
  return wynik
}

/**
 * Jedna zakładka. „Do odpowiedzi” rośnie od najdłużej czekającej - sprawy po
 * terminie są na górze; pozostałe od najnowszej, stronami po kluczu.
 */
export async function listaSpraw(status: Status, po: string | null, ile = NA_STRONE): Promise<StronaSpraw> {
  const s = sprawyRef()
  if (status === 'do-odpowiedzi') {
    // Niezmiennik: `oczekujeOd` mają tylko sprawy Do odpowiedzi.
    const z = await s.where('oczekujeOd', '>', 0).orderBy('oczekujeOd').limit(MAKS_DO_ODPOWIEDZI).get()
    return { sprawy: z.docs.map((d) => naSprawe(d.id, d.data())), nastepna: null }
  }
  let q = s.where('klucz', '>=', `${status}|`).where('klucz', '<', `${status}|${KONIEC}`).orderBy('klucz', 'desc')
  if (po) q = q.startAfter(po)
  const z = await q.limit(ile + 1).get()
  const docs = z.docs.slice(0, ile)
  return {
    sprawy: docs.map((d) => naSprawe(d.id, d.data())),
    nastepna: z.docs.length > ile ? String(docs[docs.length - 1].get('klucz')) : null,
  }
}

/** Jednorazowo: sprawy zapisane przed częścią 2a dostają klucz listy. Zwraca liczbę poprawionych. */
export async function uzupelnijKlucze(): Promise<number> {
  const s = sprawyRef()
  const z = await s.get()
  const doPoprawy = z.docs.filter((d) => d.get('klucz') !== kluczListy(naSprawe(d.id, d.data())))
  for (let i = 0; i < doPoprawy.length; i += PARTIA) {
    const partia = s.firestore.batch()
    for (const d of doPoprawy.slice(i, i + PARTIA)) partia.update(d.ref, { klucz: kluczListy(naSprawe(d.id, d.data())) })
    await partia.commit()
  }
  await zapiszStan({ wersjaDanych: WERSJA_KLUCZY })
  return doPoprawy.length
}

/** Wszystkie sprawy - do jednorazowego przeliczenia i porównania z etykietami (setki dokumentów, nie tysiące). */
export async function wszystkieSprawy(): Promise<Sprawa[]> {
  const z = await sprawyRef().get()
  return z.docs.map((d) => naSprawe(d.id, d.data()))
}

/**
 * Po zapisie Zespołu (spec Skrzynki 4 §7.4): przekazania i przypisania `auto`
 * osób spoza `imiona` znikają od razu, bez czekania na nową wiadomość w wątku.
 * Przypisania ręcznego nie rusza. Zwraca liczbę poprawionych spraw.
 */
export async function wyczyscNieaktualne(imiona: string[]): Promise<number> {
  const kol = sprawyRef()
  const zmiany = (await wszystkieSprawy()).flatMap((s) => {
    const z: DocumentData = {}
    if (s.przekazanie && !imiona.includes(s.przekazanie.osoba)) z.przekazanie = null
    if (s.przypisanaZrodlo === 'auto' && s.przypisana && !imiona.includes(s.przypisana)) {
      z.przypisana = null
      z.przypisanaZrodlo = null
    }
    return Object.keys(z).length ? [{ id: s.id, z }] : []
  })
  for (let i = 0; i < zmiany.length; i += PARTIA) {
    const partia = kol.firestore.batch()
    for (const { id, z } of zmiany.slice(i, i + PARTIA)) partia.update(kol.doc(id), z)
    await partia.commit()
  }
  return zmiany.length
}

export async function czytajSprawe(id: string): Promise<Sprawa | null> {
  const d = (await sprawyRef().doc(id).get()).data()
  return d ? naSprawe(id, d) : null
}

/**
 * Ręczna zmiana z panelu, w transakcji. Niezmiennik: czas czekania ma tylko
 * „Do odpowiedzi”, a ręczne oznaczenie liczy go od teraz. `zmieniono` = teraz
 * - synchronizacja nie nadpisze sprawy zmienionej w trakcie jej pracy.
 */
export async function zmienSprawe(
  id: string,
  z: { status?: Status; przypisana?: string | null; nowa?: boolean; kategoria?: Kategoria },
  teraz = Date.now(),
): Promise<Sprawa | null> {
  const ref = sprawyRef().doc(id)
  return ref.firestore.runTransaction(async (t) => {
    const d = (await t.get(ref)).data()
    if (!d) return null
    const s = naSprawe(id, d)
    const nowa: Sprawa = {
      ...s,
      // Każda zmiana przypisania w panelu, także wyczyszczenie, jest ręczna - automat z DW jej nie rusza.
      ...(z.przypisana !== undefined ? { przypisana: z.przypisana, przypisanaZrodlo: 'reczne' as const } : {}),
      ...(z.nowa !== undefined ? { nowa: z.nowa } : {}),
      ...(z.kategoria !== undefined ? { kategoria: z.kategoria, kategoriaReczna: true, regula: 'reczna' } : {}),
      zmieniono: teraz,
    }
    if (z.status) nowa.przekazanie = null
    if (z.status && z.status !== s.status) {
      nowa.status = z.status
      nowa.oczekujeOd = z.status === 'do-odpowiedzi' ? teraz : null
    }
    t.set(ref, doZapisu(nowa))
    return nowa
  })
}

/** Uzgodnione etykiety Gmaila przy sprawach. Sam ten zapis - statusu zmienionego w międzyczasie nie rusza. */
export async function zapiszGmail(l: { id: string; gmail: StanWGmailu }[]): Promise<void> {
  const kol = sprawyRef()
  for (let i = 0; i < l.length; i += PARTIA) {
    const partia = kol.firestore.batch()
    for (const { id, gmail } of l.slice(i, i + PARTIA)) partia.update(kol.doc(id), { gmail })
    await partia.commit()
  }
}

/** Rezerwuje `ile` kolejnych numerów roku i zwraca pierwszy. */
export async function nadajNumery(rok: number, ile: number): Promise<number> {
  const ref = skrzynkaLicznikRef('numery')
  return ref.firestore.runTransaction(async (t) => {
    const ostatni = liczba((await t.get(ref)).data()?.[String(rok)])
    t.set(ref, { [String(rok)]: ostatni + ile }, { merge: true })
    return ostatni + 1
  })
}

/** Miejsce na jedną zwrotkę: adres nie częściej niż raz na 7 dni i dzienny limit dla całej skrzynki. */
export async function zarezerwujZwrotke(email: string, teraz: number, limit: number): Promise<'ok' | 'niedawno' | 'limit'> {
  const adres = zwrotkiRef().doc(email.toLowerCase())
  const licznik = skrzynkaLicznikRef('zwrotki')
  const { rok, miesiac, dzien } = dzisWarszawa(new Date(teraz))
  const dzis = `${rok}-${miesiac}-${dzien}`
  return adres.firestore.runTransaction(async (t) => {
    const ostatnia = liczba((await t.get(adres)).data()?.kiedy)
    const l = (await t.get(licznik)).data()
    if (ostatnia && teraz - ostatnia < DNI_MIEDZY_ZWROTKAMI * DZIEN_MS) return 'niedawno'
    const ile = l?.dzien === dzis ? liczba(l.ile) : 0
    if (ile >= limit) return 'limit'
    t.set(adres, { kiedy: teraz })
    t.set(licznik, { dzien: dzis, ile: ile + 1 })
    return 'ok'
  })
}

/** Adresy, którym wolno już wysłać kolejną zwrotkę, nie są do niczego potrzebne - cron je usuwa. */
export async function usunStareZwrotki(teraz: number): Promise<void> {
  const k = zwrotkiRef()
  for (;;) {
    const z = await k.where('kiedy', '<', teraz - DNI_MIEDZY_ZWROTKAMI * DZIEN_MS).limit(PARTIA).get()
    if (z.empty) return
    const partia = k.firestore.batch()
    for (const d of z.docs) partia.delete(d.ref)
    await partia.commit()
  }
}

/** Lista „zawsze pomijaj” - małymi literami, bez powtórzeń. */
export async function dodajPomijanie(rodzaj: 'adres' | 'domena', wartosc: string): Promise<void> {
  const ref = skrzynkaUstawieniaRef()
  const pole = rodzaj === 'adres' ? 'pomijaneAdresy' : 'pomijaneDomeny'
  const v = wartosc.toLowerCase()
  await ref.firestore.runTransaction(async (t) => {
    const d = (await t.get(ref)).data()
    const lista = Array.isArray(d?.[pole]) ? (d[pole] as unknown[]).filter((x): x is string => typeof x === 'string') : []
    if (!lista.includes(v)) t.set(ref, { [pole]: [...lista, v] }, { merge: true })
  })
}

/** Skład zarządu z ustawień Planera - lista do przypisywania spraw. */
export async function skladZarzadu(): Promise<string[]> {
  return naSklad((await ustawieniaRef('sklad').get()).data())
}

/**
 * Zapis wyniku synchronizacji. Organizacje tylko nowe - nazwę i typ
 * właściciel poprawia ręcznie. Kontakt bez imienia nie kasuje znanego.
 */
export async function zapiszWynik(w: { sprawy: Sprawa[]; kontakty: Kontakt[]; organizacje: Organizacja[] }): Promise<void> {
  const sprawy = sprawyRef()
  const kontakty = kontaktyRef()
  const organizacje = organizacjeRef()
  const baza = sprawy.firestore
  const orgUnikalne = [...new Map(w.organizacje.map((o) => [o.domena, o])).values()]
  const istniejace = orgUnikalne.length ? await baza.getAll(...orgUnikalne.map((o) => organizacje.doc(o.domena))) : []
  const nowe = orgUnikalne.filter((_, i) => !istniejace[i].exists)

  // Jedna osoba z kilkoma wątkami w partii to jeden zapis; wersja z imieniem wygrywa.
  const kontaktyUnikalne = [...w.kontakty.reduce((m, k) => (m.get(k.email)?.imie && !k.imie ? m : m.set(k.email, k)), new Map<string, Kontakt>()).values()]

  const zapisy = [
    ...w.sprawy.map((s) => ({ ref: sprawy.doc(s.id), dane: doZapisu(s), scal: false })),
    ...kontaktyUnikalne.map((k) => ({
      ref: kontakty.doc(k.email),
      dane: (k.imie ? k : { email: k.email, organizacja: k.organizacja, typ: k.typ }) as DocumentData,
      scal: true,
    })),
    ...nowe.map((o) => ({ ref: organizacje.doc(o.domena), dane: o as DocumentData, scal: false })),
  ]
  for (let i = 0; i < zapisy.length; i += PARTIA) {
    const partia = baza.batch()
    for (const z of zapisy.slice(i, i + PARTIA)) {
      if (z.scal) partia.set(z.ref, z.dane, { merge: true })
      else partia.set(z.ref, z.dane)
    }
    await partia.commit()
  }
}

/** Stopka dopisywana do odpowiedzi, dopóki właściciel nie ustawi własnej („-- ” to znacznik podpisu w poczcie). */
export const DOMYSLNA_STOPKA = '-- \nSamorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu\nkontakt@samorzad.ue.wroc.pl'
export const KONTAKTY_NA_STRONE = 100
/** Karta osoby albo organizacji - tyle spraw wystarczy; więcej ma tylko poczta masowa. */
const MAKS_NA_KARCIE = 200

const listaTekstow = (x: unknown) =>
  Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string').map((y) => y.toLowerCase()) : []

/** Lista tekstów bez zmiany wielkości liter; zły typ - `zapas`. */
const teksty = (x: unknown, zapas: string[]) =>
  Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string' && y.trim() !== '') : zapas

const obiekt = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})

/** Każdy przełącznik osobno: zły albo brakujący - wartość bezpieczna (spec §7.1). */
function naPrzelaczniki(x: unknown): Przelaczniki {
  const o = obiekt(x)
  const wynik = { ...DOMYSLNE_PRZELACZNIKI }
  for (const k of Object.keys(wynik) as (keyof Przelaczniki)[]) if (typeof o[k] === 'boolean') wynik[k] = o[k] as boolean
  return wynik
}

function naZespol(x: unknown): OsobaZespolu[] {
  if (!Array.isArray(x)) return []
  return x.flatMap((y) => {
    const o = obiekt(y)
    const imie = typeof o.imie === 'string' ? o.imie.trim() : ''
    const adresy = listaTekstow(o.adresy)
    if (!imie || !adresy.length) return []
    const kategorie = Array.isArray(o.kategorie) ? o.kategorie.flatMap((k) => naKategorie(k) ?? []) : []
    return [{ imie, adresy, obszary: teksty(o.obszary, []), kategorie }]
  })
}

function naKlasyfikacje(x: unknown): ListyKlasyfikacji {
  const o = obiekt(x)
  const d = DOMYSLNA_KLASYFIKACJA
  const n = obiekt(o.nadawcy)
  const prog = o.progAdresatow
  const etykiety = Object.entries(obiekt(o.etykiety)).filter(([k, v]) => naKategorie(k) && typeof v === 'string')
  return {
    prefiksyFormularza: teksty(o.prefiksyFormularza, d.prefiksyFormularza),
    nadawcy: {
      'systemy-ci': teksty(n['systemy-ci'], d.nadawcy['systemy-ci']),
      'systemy-kody': teksty(n['systemy-kody'], d.nadawcy['systemy-kody']),
      'systemy-google': teksty(n['systemy-google'], d.nadawcy['systemy-google']),
    },
    slowaKodow: teksty(o.slowaKodow, d.slowaKodow),
    slowaPromocji: teksty(o.slowaPromocji, d.slowaPromocji),
    slowaOferty: teksty(o.slowaOferty, d.slowaOferty),
    progAdresatow: typeof prog === 'number' && Number.isInteger(prog) && prog >= 2 ? prog : d.progAdresatow,
    etykiety: { ...d.etykiety, ...Object.fromEntries(etykiety) },
  }
}

function naZwrotke(x: unknown): UstawieniaZwrotki {
  const o = obiekt(x)
  const d = DOMYSLNA_ZWROTKA
  const t = obiekt(o.tresci)
  const tresc = (w: TrescZwrotki) => {
    const y = obiekt(t[w])
    return { pl: typeof y.pl === 'string' ? y.pl : d.tresci[w].pl, en: typeof y.en === 'string' ? y.en : d.tresci[w].en }
  }
  const warianty = Object.entries(obiekt(o.warianty)).filter(([k, v]) => naKategorie(k) && [...TRESCI_ZWROTKI, 'brak'].includes(v as string))
  return {
    tresci: Object.fromEntries(TRESCI_ZWROTKI.map((w) => [w, tresc(w)])) as UstawieniaZwrotki['tresci'],
    warianty: { ...d.warianty, ...Object.fromEntries(warianty) },
    linkRodo: typeof o.linkRodo === 'string' ? o.linkRodo : d.linkRodo,
    limitDzienny: typeof o.limitDzienny === 'number' && o.limitDzienny > 0 ? o.limitDzienny : d.limitDzienny,
    zatwierdzona: o.zatwierdzona === true,
    prefiksNumeru: typeof o.prefiksNumeru === 'string' && o.prefiksNumeru ? o.prefiksNumeru : d.prefiksNumeru,
  }
}

export async function czytajUstawienia(): Promise<UstawieniaSkrzynki> {
  const d = (await skrzynkaUstawieniaRef().get()).data()
  return {
    stopka: typeof d?.stopka === 'string' ? d.stopka : DOMYSLNA_STOPKA,
    stopkaHtml: typeof d?.stopkaHtml === 'string' ? stopkaZKodu(d.stopkaHtml) : '',
    pomijaneAdresy: listaTekstow(d?.pomijaneAdresy),
    pomijaneDomeny: listaTekstow(d?.pomijaneDomeny),
    przelaczniki: naPrzelaczniki(d?.przelaczniki),
    zespol: naZespol(d?.zespol),
    klasyfikacja: naKlasyfikacje(d?.klasyfikacja),
    zwrotka: naZwrotke(d?.zwrotka),
  }
}

export async function zapiszUstawienia(z: Partial<UstawieniaSkrzynki>): Promise<UstawieniaSkrzynki> {
  await skrzynkaUstawieniaRef().set(z, { merge: true })
  return czytajUstawienia()
}

const naKontakt = (email: string, x: DocumentData): Kontakt => ({
  email,
  imie: String(x.imie ?? ''),
  organizacja: typeof x.organizacja === 'string' ? x.organizacja : null,
  typ: x.typ === 'student' ? 'student' : null,
})

const naOrganizacje = (domena: string, x: DocumentData): Organizacja => ({
  domena,
  nazwa: String(x.nazwa ?? '') || domena,
  typ: TYPY_ORGANIZACJI.includes(x.typ as TypOrganizacji) ? (x.typ as TypOrganizacji) : 'inne',
})

const odNajnowszej = (a: Sprawa, b: Sprawa) => b.ostatnia.kiedy - a.ostatnia.kiedy

/** Kontakty alfabetycznie po adresie, stronami - sortowanie po jednym polu nie wymaga indeksu złożonego. */
export async function listaKontaktow(po: string | null, ile = KONTAKTY_NA_STRONE): Promise<StronaKontaktow> {
  let q = kontaktyRef().orderBy('email')
  if (po) q = q.startAfter(po)
  const z = await q.limit(ile + 1).get()
  const docs = z.docs.slice(0, ile)
  return {
    kontakty: docs.map((d) => naKontakt(d.id, d.data())),
    nastepna: z.docs.length > ile ? docs[docs.length - 1].id : null,
  }
}

/** Osoba ze swoimi sprawami od najnowszej. Równość na jednym polu - też bez indeksu złożonego. */
export async function kartaKontaktu(email: string): Promise<KartaKontaktu | null> {
  const [k, s] = await Promise.all([
    kontaktyRef().doc(email).get(),
    sprawyRef().where('kontakt', '==', email).limit(MAKS_NA_KARCIE).get(),
  ])
  const d = k.data()
  if (!d) return null
  return { kontakt: naKontakt(email, d), sprawy: s.docs.map((x) => naSprawe(x.id, x.data())).sort(odNajnowszej) }
}

/** Organizacji jest najwyżej kilkaset - całość, po polsku alfabetycznie (Firestore sortowałby wielkie litery przed małymi). */
export async function listaOrganizacji(): Promise<Organizacja[]> {
  const z = await organizacjeRef().limit(1000).get()
  return z.docs.map((d) => naOrganizacje(d.id, d.data())).sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
}

export async function kartaOrganizacji(domena: string): Promise<KartaOrganizacji | null> {
  const [o, k, s] = await Promise.all([
    organizacjeRef().doc(domena).get(),
    kontaktyRef().where('organizacja', '==', domena).limit(MAKS_NA_KARCIE).get(),
    sprawyRef().where('organizacja', '==', domena).limit(MAKS_NA_KARCIE).get(),
  ])
  const d = o.data()
  if (!d) return null
  return {
    organizacja: naOrganizacje(domena, d),
    kontakty: k.docs.map((x) => naKontakt(x.id, x.data())).sort((a, b) => a.email.localeCompare(b.email)),
    sprawy: s.docs.map((x) => naSprawe(x.id, x.data())).sort(odNajnowszej),
  }
}

/** Nazwę i typ zmienia tylko właściciel - synchronizacja zapisuje organizacje wyłącznie nowe. */
export async function zmienOrganizacje(domena: string, z: { nazwa?: string; typ?: TypOrganizacji }): Promise<Organizacja | null> {
  const ref = organizacjeRef().doc(domena)
  return ref.firestore.runTransaction(async (t) => {
    const d = (await t.get(ref)).data()
    if (!d) return null
    const nowa = { ...naOrganizacje(domena, d), ...z }
    t.set(ref, nowa)
    return nowa
  })
}

/**
 * „Rozłącz” bez usuwania: stan bez tokenu (panel i kafelek pokażą „Połącz
 * skrzynkę”), sprawy, kontakty i organizacje zostają. `wersjaDanych` zostaje,
 * żeby nie przeliczać kluczy jeszcze raz.
 */
export async function rozlaczStan(): Promise<void> {
  await skrzynkaStanRef().set({ polaczona: false, wersjaDanych: WERSJA_DANYCH })
}

/** „Rozłącz i usuń dane”: sprawy, kontakty, organizacje, dziennik działań i stan; ustawienia (stopka, pomijani) zostają. Zwraca liczbę usuniętych dokumentów. */
export async function usunDaneSkrzynki(): Promise<number> {
  let n = 0
  for (const k of [sprawyRef(), kontaktyRef(), organizacjeRef(), dzialaniaRef(), zwrotkiRef()]) {
    for (;;) {
      const z = await k.limit(PARTIA).get()
      if (z.empty) break
      const partia = k.firestore.batch()
      for (const d of z.docs) partia.delete(d.ref)
      await partia.commit()
      n += z.size
    }
  }
  await skrzynkaStanRef().delete()
  return n
}

/** Spec Skrzynki 4 §7.2: dziennik działań żyje 90 dni. */
export const RETENCJA_DZIALAN_MS = 90 * 24 * 3_600_000
const DZIALAN_NA_STRONE = 50

/**
 * Klucz wpisu: czas (15 cyfr) i id - sortowanie po jednym polu bez indeksu
 * złożonego. `kluczProbny` mają tylko wpisy próbne, więc filtr „tylko próbne”
 * to zakres po tym jednym polu.
 */
const kluczDzialania = (kiedy: number, id: string) => `${String(Math.max(0, Math.floor(kiedy))).padStart(15, '0')}|${id}`

export async function zapiszDzialania(d: Dzialanie[]): Promise<void> {
  const k = dzialaniaRef()
  for (let i = 0; i < d.length; i += PARTIA) {
    const partia = k.firestore.batch()
    for (const w of d.slice(i, i + PARTIA)) {
      const id = crypto.randomUUID()
      const klucz = kluczDzialania(w.kiedy, id)
      partia.set(k.doc(id), { ...w, klucz, ...(w.wynik === 'probnie' ? { kluczProbny: klucz } : {}) })
    }
    await partia.commit()
  }
}

function naDzialanie(id: string, x: DocumentData): Dzialanie & { id: string } {
  return {
    id,
    kiedy: liczba(x.kiedy),
    watek: String(x.watek ?? ''),
    rodzaj: ['etykieta', 'archiwum', 'autozwrotka', 'szkic'].includes(x.rodzaj) ? x.rodzaj : 'etykieta',
    szczegoly: String(x.szczegoly ?? ''),
    powod: String(x.powod ?? ''),
    wynik: x.wynik === 'wykonano' || x.wynik === 'blad' ? x.wynik : 'probnie',
  }
}

/** Dziennik od najnowszych, stronami; `po` - kursor z poprzedniej strony. */
export async function listaDzialan(o: { tylkoProbne: boolean; po: string | null }, ile = DZIALAN_NA_STRONE): Promise<StronaDzialan> {
  const pole = o.tylkoProbne ? 'kluczProbny' : 'klucz'
  let q = dzialaniaRef().where(pole, '>', '').orderBy(pole, 'desc')
  if (o.po) q = q.startAfter(o.po)
  const z = await q.limit(ile + 1).get()
  const docs = z.docs.slice(0, ile)
  return {
    dzialania: docs.map((d) => naDzialanie(d.id, d.data())),
    nastepna: z.docs.length > ile ? String(docs[docs.length - 1].get(pole)) : null,
  }
}

/** Sprzątanie z crona. Zwraca liczbę usuniętych wpisów. */
export async function usunStareDzialania(teraz: number): Promise<number> {
  const k = dzialaniaRef()
  let n = 0
  for (;;) {
    const z = await k.where('kiedy', '<', teraz - RETENCJA_DZIALAN_MS).limit(PARTIA).get()
    if (z.empty) return n
    const partia = k.firestore.batch()
    for (const d of z.docs) partia.delete(d.ref)
    await partia.commit()
    n += z.size
  }
}

export async function pomijane(): Promise<{ adresy: string[]; domeny: string[] }> {
  const d = (await skrzynkaUstawieniaRef().get()).data()
  const lista = (x: unknown) =>
    Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string').map((y) => y.toLowerCase()) : []
  return { adresy: lista(d?.pomijaneAdresy), domeny: lista(d?.pomijaneDomeny) }
}

/**
 * Liczniki kafelka - same zapytania zliczające, bez list. „Po terminie” to
 * jedno zapytanie zakresowe dzięki niezmiennikowi: `oczekujeOd` ma wartość
 * tylko w sprawach Do odpowiedzi.
 */
export async function liczniki(teraz: number): Promise<LicznikiSkrzynki> {
  const stan = await czytajStan()
  const zero = { doOdpowiedzi: 0, poTerminie: 0, doPrzejrzenia: 0, czekaNaNich: 0, wToku: 0, zalatwione: 0, pominiete: 0 }
  if (!stan) return { stan: 'brak', ...zero, ostatniaSynchronizacja: null }
  const s = sprawyRef()
  const ile = (status: Status) => s.where('status', '==', status).count().get().then((x) => x.data().count)
  const [doOdpowiedzi, poTerminie, doPrzejrzenia, czekaNaNich, wToku, zalatwione, pominiete] = await Promise.all([
    ile('do-odpowiedzi'),
    s.where('oczekujeOd', '<', progAlarmu(teraz)).count().get().then((x) => x.data().count),
    ile('do-przejrzenia'),
    ile('czeka-na-nich'),
    ile('w-toku'),
    ile('zalatwiona'),
    ile('pominieta'),
  ])
  return {
    stan: stan.polaczona ? 'polaczona' : 'rozlaczona',
    doOdpowiedzi, poTerminie, doPrzejrzenia, czekaNaNich, wToku, zalatwione, pominiete,
    ostatniaSynchronizacja: stan.ostatniaSynchronizacja,
  }
}

/** Najświeższe sprawy po terminie (czekające nie dłużej niż `dni`) - do listy „Na dziś”. */
export async function sprawyPoTerminie(teraz: number, dni: number, ile: number): Promise<{ id: string; temat: string; organizacja: string | null; oczekujeOd: number }[]> {
  const w = await sprawyRef()
    .where('oczekujeOd', '<', progAlarmu(teraz))
    .where('oczekujeOd', '>=', teraz - dni * DZIEN_MS)
    .orderBy('oczekujeOd')
    .limit(ile)
    .get()
  return w.docs.map((d) => {
    const x = naSprawe(d.id, d.data())
    return { id: x.id, temat: x.temat, organizacja: x.organizacja, oczekujeOd: x.oczekujeOd ?? teraz }
  })
}

/** Zgłoszenia od chwili `od`, zawężone do pól potrzebnych statystykom - tematy i adresy zostają na serwerze. */
export async function sprawyDoLiczb(od: number): Promise<SprawaDoLiczb[]> {
  return (await sprawyZOkresu(od)).map((s) => doLiczb(s, od))
}

export const doLiczb = ({ status, kategoria, oczekujeOd, przypisana, poczatek, pierwszaOdpowiedz }: Sprawa, od: number): SprawaDoLiczb =>
  ({ status, kategoria, oczekujeOd, przypisana, poczatek: poczatek ?? od, pierwszaOdpowiedz: pierwszaOdpowiedz ?? null })

/** Całe sprawy, które zaczęły się od `od` - z tematami, więc tylko do liczenia na serwerze. */
export async function sprawyZOkresu(od: number): Promise<Sprawa[]> {
  const w = await sprawyRef().where('poczatek', '>=', od).get()
  return w.docs.map((d) => naSprawe(d.id, d.data()))
}

/** Sprawy z ruchem w ostatnich `dni` dniach, od najnowszej - z nich liczą się przypomnienia. */
export async function sprawyZRuchem(teraz: number, dni: number, ile: number): Promise<Sprawa[]> {
  const w = await sprawyRef().where('ostatnia.kiedy', '>=', teraz - dni * DZIEN_MS).orderBy('ostatnia.kiedy', 'desc').limit(ile).get()
  return w.docs.map((d) => naSprawe(d.id, d.data()))
}

/** Projekt Skrzynki 4, E8: sprawa bez ruchu od 24 miesięcy znika z D.E.C.K. Mail zostaje w Gmailu. */
export const RETENCJA_SPRAW_MS = 730 * 24 * 3_600_000

/** Usuwa przeterminowane sprawy i osoby, które nie mają już żadnej innej. Zwraca liczbę usuniętych spraw. */
export async function usunStareSprawy(teraz: number): Promise<number> {
  const k = sprawyRef()
  let n = 0
  for (;;) {
    const z = await k.where('ostatnia.kiedy', '<', teraz - RETENCJA_SPRAW_MS).limit(PARTIA).get()
    if (z.empty) return n
    const osoby = new Set(z.docs.map((d) => d.get('kontakt')).filter((x): x is string => typeof x === 'string'))
    const partia = k.firestore.batch()
    for (const d of z.docs) partia.delete(d.ref)
    await partia.commit()
    n += z.docs.length
    for (const email of osoby) {
      if ((await k.where('kontakt', '==', email).limit(1).get()).empty) await kontaktyRef().doc(email).delete()
    }
  }
}

const MAKS_PO_TERMINIE = 10
const MAKS_ORGANIZACJI = 10
const DZIEN_MS = 86_400_000
const DNI_RUCHU = 7
/** Północ (Warszawa) dnia, w którym wypada chwila `ms`. */
const polnocDnia = (ms: number) => polnocWarszawa(dzisWarszawa(new Date(ms)))
/**
 * Przy obecnym ruchu (ok. 4 sprawy tygodniowo) 100 najświeższych spraw z 7 dni
 * to całe okno; przy ponad 100 tygodniowo limit je skraca (plan, ryzyko 2).
 */
const MAKS_RUCHU = 100
/** Do przejrzenia i Pominięte to głównie reklamy i newslettery - nie ruch z organizacją. */
const POZA_RUCHEM = new Set<unknown>(['do-przejrzenia', 'pominieta'])

/**
 * Obraz skrzynki dla asystenta: liczby (te same co na kafelku), najdłużej
 * czekające sprawy po terminie i organizacje z ruchem w 7 dni. `null` -
 * skrzynka niepołączona albo liczniki zawiodły: sekcja jest wtedy `null`.
 * Dni czekania i okno ruchu liczone w dniach kalendarzowych (Warszawa): sam
 * upływ godzin w ciągu dnia nie zmienia obrazu, więc nie zmienia też śladu
 * odprawy (`sladKontekstu`) i nie wywołuje nowej odprawy bez nowej poczty.
 */
export async function obrazSkrzynki(teraz: number, l: LicznikiSkrzynki | null): Promise<ObrazSkrzynki | null> {
  if (!l || l.stan !== 'polaczona') return null
  const s = sprawyRef()
  const dzis = dzisWarszawa(new Date(teraz))
  const polnoc = polnocWarszawa(dzis)
  const [poTerminie, ruch] = await Promise.all([
    // Niezmiennik: `oczekujeOd` mają tylko sprawy Do odpowiedzi.
    s.where('oczekujeOd', '<', progAlarmu(teraz)).orderBy('oczekujeOd').limit(MAKS_PO_TERMINIE).get(),
    s.where('ostatnia.kiedy', '>=', polnocWarszawa(przesunDate(dzis, -DNI_RUCHU))).orderBy('ostatnia.kiedy', 'desc').limit(MAKS_RUCHU).get(),
  ])
  const ile = new Map<string, number>()
  for (const d of ruch.docs) {
    if (POZA_RUCHEM.has(d.get('status'))) continue
    const o = d.get('organizacja')
    if (typeof o === 'string') ile.set(o, (ile.get(o) ?? 0) + 1)
  }
  const domeny = [...ile].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, MAKS_ORGANIZACJI).map(([d]) => d)
  const org = organizacjeRef()
  const nazwy = domeny.length ? await s.firestore.getAll(...domeny.map((d) => org.doc(d))) : []
  return {
    liczby: { doOdpowiedzi: l.doOdpowiedzi, poTerminie: l.poTerminie, doPrzejrzenia: l.doPrzejrzenia, czekaNaNich: l.czekaNaNich, wToku: l.wToku },
    poTerminie: poTerminie.docs.map((d) => {
      const x = naSprawe(d.id, d.data())
      // Zaokrąglenie: dzień zmiany czasu ma 23 albo 25 godzin.
      return { temat: x.temat, organizacja: x.organizacja, dniCzekania: Math.round((polnoc - polnocDnia(x.oczekujeOd ?? teraz)) / DZIEN_MS) }
    }),
    aktywneOrganizacje: domeny.map((d, i) => ({ nazwa: naOrganizacje(d, nazwy[i]?.data() ?? {}).nazwa, domena: d, sprawy: ile.get(d) ?? 0 })),
  }
}
