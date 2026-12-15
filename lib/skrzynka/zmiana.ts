import { czystyHtml } from './html'
import { organizacjaZEmaila } from './kontakty'
import {
  KATEGORIE, KATEGORIE_SPRAW, STATUSY, TYPY_ORGANIZACJI, type Kategoria, type ListyKlasyfikacji, type OsobaZespolu, type Przelaczniki, type Status,
  type TypOrganizacji, type UstawieniaSkrzynki, type ZmianaSprawy,
} from './typy'

/** Walidacja ciała PATCH sprawy. Przypisać można tylko osobę ze Składu zarządu albo nikogo. */
export function sprawdzZmiane(body: unknown, sklad: string[]): ZmianaSprawy | null {
  if (!body || typeof body !== 'object') return null
  const x = body as Record<string, unknown>
  const z: ZmianaSprawy = {}
  if (x.status !== undefined) {
    if (!STATUSY.includes(x.status as Status)) return null
    z.status = x.status as Status
  }
  if (x.przypisana !== undefined) {
    if (x.przypisana !== null && !(typeof x.przypisana === 'string' && sklad.includes(x.przypisana))) return null
    z.przypisana = x.przypisana as string | null
  }
  if (x.pomin !== undefined) {
    if (x.pomin !== 'adres' && x.pomin !== 'domena') return null
    z.pomin = x.pomin
  }
  if (x.kategoria !== undefined) {
    if (!KATEGORIE.includes(x.kategoria as Kategoria)) return null
    z.kategoria = x.kategoria as Kategoria
  }
  return Object.keys(z).length ? z : null
}

const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/
const DOMENA = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/
export const MAKS_STOPKI = 1000
/** Stopka HTML może mieć małe obrazki wklejone jako dane - stąd duży zapas. */
export const MAKS_STOPKI_HTML = 100_000
const MAKS_LISTY = 1000
const MAKS_NAZWY = 120

/** Lista z formularza: małymi literami, bez spacji na brzegach i bez powtórzeń; `null` - to nie lista tekstów. */
function lista(x: unknown): string[] | null {
  if (!Array.isArray(x) || x.length > MAKS_LISTY || !x.every((y) => typeof y === 'string')) return null
  return [...new Set(x.map((y: string) => y.trim().toLowerCase()).filter(Boolean))]
}

/** Zmiana ustawień z panelu: przełączniki i reguły kategorii mogą być częściowe - trasa scala je z obecnymi. */
export type ZmianaUstawien = Partial<Omit<UstawieniaSkrzynki, 'przelaczniki' | 'klasyfikacja'>> & {
  przelaczniki?: Partial<Przelaczniki>
  klasyfikacja?: Partial<Omit<ListyKlasyfikacji, 'nadawcy'>> & { nadawcy?: Partial<ListyKlasyfikacji['nadawcy']> }
}

/** Przełączniki, których E1/E2 jeszcze nie obsługuje - włączenie zablokowane do ich etapu. */
const PRZYSZLE: Partial<Record<keyof Przelaczniki, string>> = {
  etykiety: 'Zapis etykiet będzie dostępny od etapu E3.',
  autozwrotka: 'Autozwrotka będzie dostępna od etapu E4.',
  szkice: 'Szkice w Gmailu będą dostępne od etapu E7.',
}
const PRZELACZNIKI: (keyof Przelaczniki)[] = ['synchronizacja', 'trybProbny', 'etykiety', 'autozwrotka', 'szkice', 'asystent']
const MAKS_OSOB = 30
const MAKS_NA_OSOBE = 10
const MAKS_OBSZARU = 60
const MAKS_REGUL = 200
const MAKS_ETYKIETY = 100

const obiekt = (x: unknown): Record<string, unknown> | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null)

/** Lista tekstów bez zmiany wielkości liter: przycięta, bez pustych i powtórzeń; `null` - zły typ albo za długa. */
function listaSurowa(x: unknown, maks = MAKS_REGUL, dlugosc = 200): string[] | null {
  if (!Array.isArray(x) || x.length > maks || !x.every((y) => typeof y === 'string' && y.length <= dlugosc)) return null
  return [...new Set((x as string[]).map((y) => y.trim()).filter(Boolean))]
}

function sprawdzPrzelaczniki(x: unknown): { z: Partial<Przelaczniki> } | { blad: string } {
  const o = obiekt(x)
  if (!o || !Object.keys(o).every((k) => PRZELACZNIKI.includes(k as keyof Przelaczniki) && typeof o[k] === 'boolean')) {
    return { blad: 'Niepoprawne przełączniki' }
  }
  for (const [k, komunikat] of Object.entries(PRZYSZLE)) if (o[k] === true) return { blad: komunikat }
  return { z: o as Partial<Przelaczniki> }
}

export interface KontekstUstawien {
  sklad: string[]
  nasz: string
  /** Imiona zapisane już w Zespole - mogą zostać, choć wypadły ze Składu. */
  obecni?: string[]
}

function sprawdzZespol(x: unknown, k: KontekstUstawien): { z: OsobaZespolu[] } | { blad: string } {
  if (!Array.isArray(x) || x.length > MAKS_OSOB) return { blad: 'Niepoprawny Zespół' }
  const domena = k.nasz.toLowerCase().split('@')[1] ?? ''
  const czyje = new Map<string, string>()
  const wynik: OsobaZespolu[] = []
  for (const y of x) {
    const o = obiekt(y)
    const adresy = o ? lista(o.adresy) : null
    const obszary = o ? listaSurowa(o.obszary ?? [], MAKS_NA_OSOBE, MAKS_OBSZARU) : null
    const kategorie = o?.kategorie ?? []
    const dobreKategorie = Array.isArray(kategorie) && kategorie.every((c) => KATEGORIE_SPRAW.includes(c as Kategoria))
    if (!o || typeof o.imie !== 'string' || !adresy || adresy.length > MAKS_NA_OSOBE || !obszary || !dobreKategorie) return { blad: 'Niepoprawny Zespół' }
    const imie = o.imie.trim()
    // Kto już jest w Zespole, a wypadł ze Składu („nieaktualne”), może zostać - inaczej jedna taka osoba blokuje każdy zapis.
    if (!k.sklad.includes(imie) && !k.obecni?.includes(imie)) return { blad: `Osoby ${imie} nie ma w Składzie zarządu.` }
    if (wynik.some((w) => w.imie === imie)) return { blad: `Osoba ${imie} jest już w Zespole.` }
    if (!adresy.length) return { blad: `Osoba ${imie} potrzebuje co najmniej jednego adresu.` }
    for (const a of adresy) {
      if (!EMAIL.test(a)) return { blad: `To nie wygląda na adres e-mail: ${a}` }
      if (!a.endsWith(`@${domena}`)) return { blad: `Adres ${a} nie jest w domenie ${domena}.` }
      if (a === k.nasz.toLowerCase()) return { blad: 'Adresu kontakt@ nie przypisuj osobie - to skrzynka całego samorządu.' }
      const ktos = czyje.get(a)
      if (ktos) return { blad: `Adres ${a} jest już przypisany do ${ktos}.` }
      czyje.set(a, imie)
    }
    wynik.push({ imie, adresy, obszary, kategorie: kategorie as Kategoria[] })
  }
  return { z: wynik }
}

function sprawdzKlasyfikacje(x: unknown): { z: NonNullable<ZmianaUstawien['klasyfikacja']> } | { blad: string } {
  const o = obiekt(x)
  const zla = { blad: 'Niepoprawne reguły kategorii' }
  if (!o) return zla
  const z: NonNullable<ZmianaUstawien['klasyfikacja']> = {}
  for (const pole of ['prefiksyFormularza', 'slowaKodow', 'slowaPromocji', 'slowaOferty'] as const) {
    if (o[pole] === undefined) continue
    const l = listaSurowa(o[pole])
    if (!l) return zla
    z[pole] = l
  }
  if (o.nadawcy !== undefined) {
    const n = obiekt(o.nadawcy)
    if (!n) return zla
    const nadawcy: Partial<ListyKlasyfikacji['nadawcy']> = {}
    for (const [klucz, v] of Object.entries(n)) {
      const l = listaSurowa(v)
      if (!['systemy-ci', 'systemy-kody', 'systemy-google'].includes(klucz) || !l) return zla
      nadawcy[klucz as keyof ListyKlasyfikacji['nadawcy']] = l.map((y) => y.toLowerCase())
    }
    z.nadawcy = nadawcy
  }
  if (o.progAdresatow !== undefined) {
    const p = o.progAdresatow
    if (typeof p !== 'number' || !Number.isInteger(p) || p < 2 || p > 50) return { blad: 'Próg adresatów musi być liczbą od 2 do 50.' }
    z.progAdresatow = p
  }
  if (o.etykiety !== undefined) {
    const e = obiekt(o.etykiety)
    if (!e) return zla
    const etykiety: Partial<Record<Kategoria, string>> = {}
    for (const [klucz, v] of Object.entries(e)) {
      // Pusta nazwa = kategoria bez etykiety w Gmailu (zapis etykiet ją pomija).
      if (!KATEGORIE.includes(klucz as Kategoria) || typeof v !== 'string' || v.length > MAKS_ETYKIETY) return zla
      etykiety[klucz as Kategoria] = v.trim()
    }
    z.etykiety = etykiety
  }
  return Object.keys(z).length ? { z } : zla
}

/**
 * Walidacja PATCH ustawień skrzynki. Domeny skrzynek prywatnych (gmail.com)
 * i studentów nie da się pominąć w całości - jak przy „Pomiń zawsze” w sprawie.
 * Zespół: imiona ze Składu zarządu (albo już zapisane w Zespole), adresy z domeny samorządu, każdy adres u jednej osoby.
 */
export function sprawdzUstawienia(
  body: unknown,
  k: KontekstUstawien = { sklad: [], nasz: '' },
): { zmiana: ZmianaUstawien } | { blad: string } {
  if (!body || typeof body !== 'object') return { blad: 'Niepoprawne ustawienia' }
  const x = body as Record<string, unknown>
  const z: ZmianaUstawien = {}
  if (x.stopka !== undefined) {
    if (typeof x.stopka !== 'string' || x.stopka.length > MAKS_STOPKI) return { blad: `Stopka może mieć najwyżej ${MAKS_STOPKI} znaków.` }
    z.stopka = x.stopka
  }
  if (x.stopkaHtml !== undefined) {
    if (typeof x.stopkaHtml !== 'string' || x.stopkaHtml.length > MAKS_STOPKI_HTML) {
      return { blad: `Stopka HTML może mieć najwyżej ${MAKS_STOPKI_HTML} znaków.` }
    }
    z.stopkaHtml = czystyHtml(x.stopkaHtml).trim()
  }
  if (x.pomijaneAdresy !== undefined) {
    const l = lista(x.pomijaneAdresy)
    if (!l) return { blad: 'Niepoprawna lista adresów' }
    const zly = l.find((a) => !EMAIL.test(a))
    if (zly !== undefined) return { blad: `To nie wygląda na adres e-mail: ${zly}` }
    z.pomijaneAdresy = l
  }
  if (x.pomijaneDomeny !== undefined) {
    const l = lista(x.pomijaneDomeny)
    if (!l) return { blad: 'Niepoprawna lista domen' }
    const zla = l.find((d) => !DOMENA.test(d))
    if (zla !== undefined) return { blad: `To nie wygląda na domenę: ${zla}` }
    const prywatna = l.find((d) => !organizacjaZEmaila(`x@${d}`))
    if (prywatna !== undefined) return { blad: `Domeny ${prywatna} nie można pominąć w całości - dodaj pojedyncze adresy.` }
    z.pomijaneDomeny = l
  }
  if (x.przelaczniki !== undefined) {
    const p = sprawdzPrzelaczniki(x.przelaczniki)
    if ('blad' in p) return p
    z.przelaczniki = p.z
  }
  if (x.zespol !== undefined) {
    const p = sprawdzZespol(x.zespol, k)
    if ('blad' in p) return p
    z.zespol = p.z
  }
  if (x.klasyfikacja !== undefined) {
    const p = sprawdzKlasyfikacje(x.klasyfikacja)
    if ('blad' in p) return p
    z.klasyfikacja = p.z
  }
  return Object.keys(z).length ? { zmiana: z } : { blad: 'Brak zmian' }
}

/** Walidacja PATCH organizacji: nazwa (1-120 znaków) albo typ z listy. */
export function sprawdzOrganizacje(body: unknown): { domena: string; zmiana: { nazwa?: string; typ?: TypOrganizacji } } | null {
  if (!body || typeof body !== 'object') return null
  const x = body as Record<string, unknown>
  if (typeof x.domena !== 'string' || !x.domena) return null
  const zmiana: { nazwa?: string; typ?: TypOrganizacji } = {}
  if (x.nazwa !== undefined) {
    const n = typeof x.nazwa === 'string' ? x.nazwa.trim() : ''
    if (!n || n.length > MAKS_NAZWY) return null
    zmiana.nazwa = n
  }
  if (x.typ !== undefined) {
    if (!TYPY_ORGANIZACJI.includes(x.typ as TypOrganizacji)) return null
    zmiana.typ = x.typ as TypOrganizacji
  }
  return Object.keys(zmiana).length ? { domena: x.domena, zmiana } : null
}
