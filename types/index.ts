export type Sezon = 'jesien' | 'wiosna'

export interface Rekrutacja {
  id: string
  edycja: string        // np. "J'25", "W'26"
  sezon: Sezon
  rok: number           // rok akademicki startu, np. 2025
  zgloszenia: number
  przyjeci: number
  created_at: string
}

/** Ilu z wszystkich przyjętych zostało na danym etapie. Wspierający osobno, nie w aktywnych. */
export interface Utrzymani {
  przyjeci: number
  aktywni: number
  wspierajacy: number
}

export interface Kohorta {
  id: string
  edycja: string
  sezon: Sezon
  rok: number
  n_czlonkow: number
  avg_retention_sem: number   // avg semestrów aktywności
  max_retention_sem: number   // max obserwowany
  in_progress: boolean        // kohorta jeszcze aktywna
  // Realna krzywa przeżycia: % aktywnych po t semestrach (index = semestr, 0..max).
  // Liczona z danych per-osoba. Gdy brak - moduł retencji używa aproksymacji.
  survival?: number[]
  /** Policzone z listy osób, a nie wpisane - wtedy `n_czlonkow` to ci, którzy zostali po okresie próbnym. */
  zLudzi?: boolean
  /** Nie przeszli okresu próbnego albo zrezygnowali od razu. */
  odpadli?: number
  /** Ilu z odpadłych to przyjęci, których nie ma na liście osób. */
  spozaListy?: number
  /** 12 miesięcy po naborze. Brak, dopóki ten semestr nie jest oznaczony. */
  poRoku?: Utrzymani
  /** Piąty semestr działania, licząc od semestru naboru. */
  piatySemestr?: Utrzymani
  created_at: string
}

export interface Komisja {
  id: string
  kod: string           // np. "P.KA."
  nazwa: string
  przewodniczacy: string | null
  created_at: string
}

export interface KpiPeriod {
  id: string
  komisja_id: string
  komisja?: Komisja
  semestr: string       // np. "letni 2025/2026"
  projekty_planowane: number
  projekty_zrealizowane: number
  kpi_custom?: Record<string, string>  // elastyczne dodatkowe KPI
  notatka: string | null
  created_at: string
}

export interface StatResult {
  r: number
  r2: number
  p_approx: string
  significant: boolean
  interpretation: string
}

export interface RegressionResult {
  r2: number
  coefficients: { name: string; beta: number; interpretation: string }[]
  prediction: number
  warning: string | null
}

// Członek kohorty - aktywność per semestr (widok per-osoba). Nazwiska tylko w Supabase.
export type CzlonekStatus = 'aktywny' | 'wspierający' | 'alumn' | 'zawieszone' | 'nieaktywny'

export interface Czlonek {
  id: string
  kohorta_edycja: string     // np. "J'24"
  imie_nazwisko: string      // na żywo prawdziwe; demo: zaślepione
  status: CzlonekStatus
  aktywnosc: number[]        // stan per semestr: 0=nieaktywny, 1=aktywny, 2=wspierający
  created_at: string
}

// Jeden pomiar metryki w jednym okresie - dokładnie jeden wiersz zakładki `kpi_punkty`.
// Format długi: dodanie kolejnego roku to dopisanie wierszy, nie zmiana kodu.
export interface KpiMetric {
  id: string
  kategoria: string          // np. 'SKS', 'Koordynatorzy', 'Frekwencja P.KA.'
  nazwa: string              // np. 'Październik', 'Wigilia', 'Gala'
  okres: string              // np. '2025/2026'
  wartosc: number
  created_at: string
}

// Punkt serii. Niesie `id` wiersza, żeby dało się edytować wartość w miejscu.
export interface PunktKpi {
  id: string
  okres: string
  wartosc: number
}

// Metryka w czasie - jednostka, którą widzi interfejs.
// Rozpoznawana po parze (kategoria, nazwa); zmiana nazwy rozrywa serię na dwie.
export interface SeriaKpi {
  kategoria: string
  nazwa: string
  punkty: PunktKpi[]         // rosnąco po okresie, bez powtórzeń
}

// Kod dostępu dla osób bez konta z hasłem. Wiąże się z przeglądarką przy
// pierwszym użyciu; `ip_pierwszy` jest tylko do wglądu i niczego nie blokuje.
export interface KodDostepu {
  id: string
  kod: string
  etykieta: string
  rola: 'board'
  urzadzenie: string
  ip_pierwszy: string
  ostatnie_uzycie: string
  aktywny: boolean
  created_at: string
}

export interface StrategicKpi {
  id: string
  title: string
  value: string
  score: number
  trend: 'up' | 'down' | 'flat'
  detail: string
  recommendation: string
}

export interface ExecutiveInsight {
  id: string
  priority: 'high' | 'medium' | 'low'
  title: string
  metric: string
  detail: string
  action: string
  href: string
}

// ─── Nabory na funkcje ───────────────────────────────────────────────────────

export type FunkcjaNaboru = 'koordynator' | 'zarzad' | 'zespol'
export type StatusNaboru = 'trwa' | 'obsadzony' | 'nieobsadzony' | 'odwolany'

/** Jeden nabór na funkcję - jeden wiersz zakładki `nabory`. Bez nazwisk kandydatów. */
export interface Nabor {
  id: string
  funkcja: FunkcjaNaboru
  projekt: string            // koordynator i zespół projektowy
  obszar: string             // członek zarządu i zespół projektowy
  rok: string                // '2026/2027'
  terminy: string            // '2027-01-10, 2027-01-24' - każdy po pierwszym to przedłużenie
  status: StatusNaboru
  created_at: string
}

// ─── Kondycja projektów ──────────────────────────────────────────────────────

/** Jeden projekt w jednej edycji - dokładnie jeden wiersz zakładki `projekty`. */
export interface Projekt {
  id: string
  projekt: string            // 'Gala', 'Adapciak'
  edycja: string             // '2025/2026' - ten sam format co w KPI
  obszar: string             // 'Kultura', 'Sport'
  budzet_plan: number        // złotówki przyznane
  budzet_wydany: number      // złotówki wydane
  przedluzenia: number       // ile razy przedłużano nabór
  aplikujacy: number
  uczestnicy: number
  partnerzy_fin: number
  partnerzy_barter: number
  problemy: string           // wolny opis, co poszło nie tak
  created_at: string
}

export type WagaFlagi = 'alarm' | 'uwaga' | 'info'

/** Zastrzeżenie wobec projektu. `detal` zawsze niesie liczby, nie samą etykietę. */
export interface Flaga {
  id: string
  waga: WagaFlagi
  tytul: string
  detal: string
}

export interface KondycjaProjektu {
  projekt: Projekt
  /** Ten sam projekt w poprzedniej edycji; `null` przy pierwszej. */
  poprzednia: Projekt | null
  flagi: Flaga[]
}
