export const TYLKO_WLASCICIEL = 'Skrzynka jest tylko dla właściciela'

/**
 * Wersja danych w `skrzynka/stan`: 2 - sprawy mają klucz listy (2a);
 * 3 - „Do odpowiedzi” przeliczone po uznaniu odpowiedzi zespołu z innych adresów samorządu;
 * 4 - kategorie, przekazania przez DW i źródło przypisania (Skrzynka 4);
 * 5 - czas zgłoszenia i pierwszej odpowiedzi, do statystyk.
 */
export const WERSJA_DANYCH = 5
/** Od tej wersji sprawy mają klucz listy. */
export const WERSJA_KLUCZY = 2

/** Vercel tnie odpowiedź funkcji na 4,5 MB - większy załącznik otwiera się w Gmailu. */
export const MAKS_POBRANIA = 4 * 1024 * 1024

export const STATUSY = ['do-przejrzenia', 'do-odpowiedzi', 'w-toku', 'czeka-na-nich', 'zalatwiona', 'pominieta'] as const
export type Status = (typeof STATUSY)[number]

export const TYPY_ORGANIZACJI = ['partner', 'sponsor', 'uczelnia', 'organizacja-studencka', 'media', 'inne'] as const
export type TypOrganizacji = (typeof TYPY_ORGANIZACJI)[number]

export type Kierunek = 'my' | 'oni'

/** Kategoria sprawy z klasyfikatora (spec Skrzynki 4, §8.1). */
export const KATEGORIE = [
  'uczelnia', 'promocja', 'oferta', 'studenci', 'nieokreslona', 'wewnetrzna',
  'systemy-ci', 'systemy-kody', 'systemy-google', 'newsletter', 'blad-doreczenia',
] as const
export type Kategoria = (typeof KATEGORIE)[number]
/** Kategorie, które są sprawą do obsługi - reszta to kontekst albo automaty. */
export const KATEGORIE_SPRAW: Kategoria[] = ['uczelnia', 'promocja', 'oferta', 'studenci', 'nieokreslona']

/** Wyłączniki modułu (spec §7.1). Automatyczna zmiana w Gmailu tylko przy włączonym przełączniku i wyłączonym trybie próbnym. */
export interface Przelaczniki {
  synchronizacja: boolean
  trybProbny: boolean
  etykiety: boolean
  autozwrotka: boolean
  szkice: boolean
  asystent: boolean
}

/** Osoba w sekcji Zespół: imię ze Składu zarządu i adresy (własny i aliasy), po których ją rozpoznajemy w DW. */
export interface OsobaZespolu {
  imie: string
  adresy: string[]
  obszary: string[]
  kategorie: Kategoria[]
}

/** Listy reguł klasyfikatora, które właściciel zmienia w panelu (spec §8.2). */
export interface ListyKlasyfikacji {
  prefiksyFormularza: string[]
  nadawcy: { 'systemy-ci': string[]; 'systemy-kody': string[]; 'systemy-google': string[] }
  slowaKodow: string[]
  slowaPromocji: string[]
  slowaOferty: string[]
  progAdresatow: number
  /** Nazwa etykiety Gmaila dla kategorii - rozwiązywana po nazwie, nigdy po ID. */
  etykiety: Partial<Record<Kategoria, string>>
}

/** Automatyczna zmiana w Gmailu, którą system wykonał albo (w trybie próbnym) tylko zapisał. */
export type RodzajDzialania = 'etykieta' | 'archiwum' | 'autozwrotka' | 'szkic'

export interface Dzialanie {
  kiedy: number
  watek: string
  rodzaj: RodzajDzialania
  /** Np. „dodaj „CRM/4 Studenci i formularz”, zdejmij INBOX”. */
  szczegoly: string
  /** Reguła albo status, z którego wynika zmiana. */
  powod: string
  wynik: 'wykonano' | 'probnie' | 'blad'
}

export interface StronaDzialan {
  dzialania: (Dzialanie & { id: string })[]
  nastepna: string | null
}

/** Etykiety stanu w Gmailu: `DO ODPOWIEDZI`, `CZEKAMY`, `ZROBIONE`. */
export type EtykietaStanu = 'do-odpowiedzi' | 'czekamy' | 'zrobione'

/** Etykiety wątku, jakie D.E.C.K. ostatnio zostawił albo zobaczył - różnica od nich to zmiana zrobiona przez człowieka. */
export interface StanWGmailu {
  status: Status
  stany: EtykietaStanu[]
  kategorie: Kategoria[]
}

export type JezykZwrotki = 'pl' | 'en' | 'oba'
/** Osobna treść dla każdego rodzaju nadawcy - student i rektorat nie dostają tego samego maila. */
export const TRESCI_ZWROTKI = ['student', 'uczelnia', 'promocja', 'ogolna'] as const
export type TrescZwrotki = (typeof TRESCI_ZWROTKI)[number]
export type WariantZwrotki = TrescZwrotki | 'brak'
export interface UstawieniaZwrotki {
  tresci: Record<TrescZwrotki, { pl: string; en: string }>
  warianty: Partial<Record<Kategoria, WariantZwrotki>>
  linkRodo: string
  limitDzienny: number
  /** Właściciel przeczytał obecną treść. Każda zmiana treści cofa zatwierdzenie. */
  zatwierdzona: boolean
  /** Początek numeru sprawy: `SSUEW` w `SSUEW-2026-0142`. */
  prefiksNumeru: string
}

/** Jeden wątek w raporcie uzgodnienia etykiet. */
export interface PozycjaUzgodnienia {
  id: string
  temat: string
  status: Status
  zmiany: string
}

export type WynikSzkicu = { wynik: 'utworzono'; dw: string | null; luki: boolean } | { wynik: 'probnie' | 'jest-szkic' }

/** Sprawa przekazana osobie z DW: czekamy na jej odpowiedź w wątku. */
export interface Przekazanie {
  osoba: string
  od: number
}

export interface Adres {
  email: string
  imie: string
}

/** Jedna wiadomość wątku - same nagłówki, bez treści. */
export interface WiadomoscMeta {
  id: string
  kiedy: number
  od: Adres | null
  /** To i DW razem - dla kodu sprzed Skrzynki 4. */
  do: Adres[]
  doTo: Adres[]
  dw: Adres[]
  /** Reply-To - prawdziwy nadawca zgłoszenia z formularza. */
  odpowiedzDo: Adres | null
  /** Sender różny od From - delegat, który wysłał z konta kontakt@. */
  nadawcaDelegat: Adres | null
  listaId: boolean
  /** List-Unsubscribe - z `listaId` i Promocjami Gmaila wyznacza newsletter (spec Skrzynki 4 §8.2, reguła 5). */
  listaWypisu: boolean
  /** X-Auto-Response-Suppress - nadawca prosi o brak automatycznych odpowiedzi. */
  bezAutoodpowiedzi: boolean
  temat: string
  etykiety: string[]
  /** `Auto-Submitted` - wysłał automat, np. nasza autozwrotka. */
  automat?: boolean
  /** `List-Unsubscribe`, `List-Id`, `Precedence: bulk/list` albo `Auto-Submitted` - poczta masowa (statusy: do przejrzenia). */
  masowa: boolean
  fragment: string
}

/** Wątek po odczytaniu: bez szkiców, spamu i kosza, od najstarszej wiadomości. */
export interface WatekZGmaila {
  id: string
  wiadomosci: WiadomoscMeta[]
}

/**
 * Status z polami, które od niego zależą.
 * Niezmiennik: `oczekujeOd !== null` wtedy i tylko wtedy, gdy status to `do-odpowiedzi`.
 */
export interface StanSprawy {
  status: Status
  oczekujeOd: number | null
  nowa: boolean
}

export interface Sprawa extends StanSprawy {
  /** Identyfikator wątku Gmaila. */
  id: string
  temat: string
  kontakt: string | null
  organizacja: string | null
  ostatnia: { kiedy: number; kierunek: Kierunek; fragment: string }
  wiadomosci: number
  /** Osoba ze Składu zarządu - furtka na przyszły dostęp zarządu. */
  przypisana: string | null
  kategoriaGmail: string | null
  zmieniono: number
  kategoria: Kategoria
  /** Reguła, która ustaliła kategorię (`6-studenci`), `reczna` po zmianie w panelu; `null` - jeszcze nie liczona. */
  regula: string | null
  kategoriaReczna: boolean
  priorytet: 'wysoki' | null
  /** Skąd przypisanie: z panelu (`reczne` - automat go nie rusza) albo z DW (`auto`). */
  przypisanaZrodlo: 'reczne' | 'auto' | null
  przekazanie: Przekazanie | null
  /** Zgłoszenie z formularza bez Reply-To - nie wiadomo, kto pisał. */
  formularzBezAdresu: boolean
  /** Kategorie z ręcznych etykiet w Gmailu - do porównania z klasyfikatorem. */
  kategorieWGmailu: Kategoria[]
  /** Ostatnio uzgodnione etykiety Gmaila; brak - wątek jeszcze nieuzgodniony. */
  gmail?: StanWGmailu | null
  /** `SSUEW-2026-0142` - dla porządku, w mailach najwyżej drobny dopisek. */
  numer?: string | null
  /** Kiedy do nas napisali; `null` - wątek zaczęliśmy my. */
  poczatek?: number | null
  /** Pierwsza odpowiedź człowieka z naszej strony - autozwrotka się nie liczy. */
  pierwszaOdpowiedz?: number | null
}

export interface Kontakt {
  email: string
  imie: string
  organizacja: string | null
  typ: 'student' | null
}

export interface Organizacja {
  domena: string
  nazwa: string
  typ: TypOrganizacji
}

export interface PostepImportu {
  trwa: boolean
  zrobione: number
  razem: number
  /** Token następnej strony - po przerwie import rusza stąd, a nie od początku. */
  strona: string | null
}

export interface LicznikiSkrzynki {
  stan: 'brak' | 'rozlaczona' | 'polaczona'
  doOdpowiedzi: number
  poTerminie: number
  doPrzejrzenia: number
  czekaNaNich: number
  wToku: number
  zalatwione: number
  pominiete: number
  ostatniaSynchronizacja: number | null
}

export type WynikSynchronizacji =
  | { stan: 'zrobione'; watki: number }
  | { stan: 'zajete' }
  | { stan: 'wylaczona' }
  | { stan: 'niepolaczona' }
  | { stan: 'rozlaczona' }

/** Strona listy spraw; `nastepna` to kursor kolejnej strony albo `null`. */
export interface StronaSpraw {
  sprawy: Sprawa[]
  nastepna: string | null
}

export interface Zalacznik {
  /** `attachmentId` Gmaila. */
  id: string
  wiadomoscId: string
  nazwa: string
  typ: string
  rozmiar: number
  /** Content-ID obrazka wklejonego w treść (stopki, logotypy) - HTML odwołuje się do niego przez `cid:`. */
  cid?: string
}

/** Wiadomość z treścią - tylko w odpowiedzi trasy, nigdy w bazie. */
export interface WiadomoscPelna {
  id: string
  kiedy: number
  od: Adres | null
  do: Adres[]
  temat: string
  tekst: string | null
  html: string | null
  zalaczniki: Zalacznik[]
  /** Małe obrazki wklejone w treść, podane przez Gmaila wprost: Content-ID → `data:`. */
  wbudowane?: Record<string, string>
}

export interface SzczegolySprawy {
  sprawa: Sprawa
  wiadomosci: WiadomoscPelna[]
  /** Dokąd pójdzie odpowiedź (Reply-To albo nadawca); `null` - nie ma do kogo odpowiedzieć. */
  adresat: string | null
  stopka: string
  /** Stopka HTML z Ustawień - pusta, gdy nie ustawiona. */
  stopkaHtml: string
  /** Przełącznik `asystent` - wyłączony: Streść i Szkic nieaktywne. */
  asystent: boolean
  /** Jest już otwarte zadanie w Orbicie z tej sprawy. */
  wOrbicie: boolean
}

/** Ręczna zmiana sprawy z panelu. `pomin` = Pominięta + nadawca (adres albo domena) na listę „zawsze pomijaj”. */
export interface ZmianaSprawy {
  status?: Status
  przypisana?: string | null
  pomin?: 'adres' | 'domena'
  kategoria?: Kategoria
}

/** Spec §2: załączniki odpowiedzi łącznie do 4 MB - żądanie do funkcji Vercela ma limit 4,5 MB. */
export const MAKS_ZALACZNIKOW = 4 * 1024 * 1024

export interface UstawieniaSkrzynki {
  stopka: string
  /** Stopka HTML (obrazki, formatowanie); pusta - odpowiedzi idą samym tekstem. */
  stopkaHtml: string
  pomijaneAdresy: string[]
  pomijaneDomeny: string[]
  przelaczniki: Przelaczniki
  zespol: OsobaZespolu[]
  klasyfikacja: ListyKlasyfikacji
  zwrotka: UstawieniaZwrotki
}

export interface StronaKontaktow {
  kontakty: Kontakt[]
  nastepna: string | null
}

export interface KartaKontaktu {
  kontakt: Kontakt
  sprawy: Sprawa[]
}

export interface KartaOrganizacji {
  organizacja: Organizacja
  kontakty: Kontakt[]
  sprawy: Sprawa[]
}

/**
 * Skrzynka w obrazie projektu dla asystenta - same liczby, tematy i domeny.
 * Bez treści, fragmentów i adresów osób (spec §9).
 */
export interface ObrazSkrzynki {
  liczby: { doOdpowiedzi: number; poTerminie: number; doPrzejrzenia: number; czekaNaNich: number; wToku: number }
  poTerminie: { temat: string; organizacja: string | null; dniCzekania: number }[]
  aktywneOrganizacje: { nazwa: string; domena: string; sprawy: number }[]
}

/** Adres jednej sprawy - z listy „Na dziś”, porannego maila i wyszukiwarki. */
export const adresSprawy = (id: string) => `/skrzynka?sprawa=${encodeURIComponent(id)}`
