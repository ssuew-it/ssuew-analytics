import { dzisWarszawa } from '@/lib/czas'
import { dniRobocze } from './roboczy'
import { DNI_ALARMU, poTerminie } from './statusy'
import { KATEGORIE_SPRAW, type Kategoria, type Kierunek, type Sprawa } from './typy'

/** Tyle ze sprawy wystarcza do liczb - bez tematu, adresu i treści. */
export type SprawaDoLiczb = Pick<Sprawa, 'status' | 'kategoria' | 'oczekujeOd' | 'przypisana'> & { poczatek: number; pierwszaOdpowiedz: number | null }

/**
 * Kiedy napisali do nas i kiedy pierwszy raz odpisał człowiek. Autozwrotka
 * nie trafia do `ws`, więc czasu odpowiedzi nie skraca. Wątek, który
 * zaczęliśmy sami, nie jest zgłoszeniem - `poczatek` to wtedy `null`.
 */
export function czasySprawy(ws: { kiedy: number }[], kier: Kierunek[]): { poczatek: number | null; pierwszaOdpowiedz: number | null } {
  if (kier[0] !== 'oni') return { poczatek: null, pierwszaOdpowiedz: null }
  const i = kier.indexOf('my')
  return { poczatek: ws[0].kiedy, pierwszaOdpowiedz: i < 0 ? null : ws[i].kiedy }
}

export interface CzasOdpowiedzi {
  srednia: number | null
  mediana: number | null
  /** Dziewięć na dziesięć odpowiedzi przyszło najpóźniej po tylu dniach roboczych. */
  p90: number | null
}

export interface WierszKategorii extends CzasOdpowiedzi {
  kategoria: Kategoria
  nowe: number
  odpowiedziane: number
  /** Odsetek 0-100 odpowiedzi w terminie; `null` - nie ma z czego liczyć. */
  wTerminie: number | null
}

export interface StatystykiSkrzynki {
  razem: Omit<WierszKategorii, 'kategoria'>
  kategorie: WierszKategorii[]
  miesiace: { rok: number; miesiac: number; nowe: number; odpowiedziane: number }[]
  /** Otwarte sprawy na osobę ze Składu; `null` - nieprzypisane. */
  obciazenie: { osoba: string | null; ile: number }[]
}

const percentyl = (rosnaco: number[], p: number) => rosnaco[Math.max(0, Math.ceil(p * rosnaco.length) - 1)]

function czas(dni: number[]): CzasOdpowiedzi {
  if (!dni.length) return { srednia: null, mediana: null, p90: null }
  const r = [...dni].sort((a, b) => a - b)
  const pol = Math.floor(r.length / 2)
  return {
    srednia: Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 10) / 10,
    mediana: r.length % 2 ? r[pol] : (r[pol - 1] + r[pol]) / 2,
    p90: percentyl(r, 0.9),
  }
}

function zlicz(sprawy: SprawaDoLiczb[], teraz: number): Omit<WierszKategorii, 'kategoria'> {
  const dni = sprawy.flatMap((s) => (s.pierwszaOdpowiedz === null ? [] : [dniRobocze(s.poczatek, s.pierwszaOdpowiedz)]))
  // Sprawa bez odpowiedzi psuje wynik dopiero po terminie. Zamkniętej bez odpowiedzi nie liczymy - ktoś uznał, że jej nie trzeba.
  const spoznione = sprawy.filter((s) => s.pierwszaOdpowiedz === null && s.status === 'do-odpowiedzi' && poTerminie(s.oczekujeOd, teraz)).length
  const mianownik = dni.length + spoznione
  return {
    nowe: sprawy.length,
    odpowiedziane: dni.length,
    ...czas(dni),
    wTerminie: mianownik ? Math.round((dni.filter((d) => d <= DNI_ALARMU).length / mianownik) * 100) : null,
  }
}

/** Liczby dla spraw, które zaczęły się od `od`. Reklamy, automaty i pominięte się nie liczą. */
export function policzStatystyki(wszystkie: SprawaDoLiczb[], od: number, teraz: number): StatystykiSkrzynki {
  const sprawy = wszystkie.filter((s) => s.poczatek >= od && KATEGORIE_SPRAW.includes(s.kategoria) && s.status !== 'pominieta')
  const miesiace: StatystykiSkrzynki['miesiace'] = []
  const koniec = dzisWarszawa(new Date(teraz))
  for (let { rok, miesiac } = dzisWarszawa(new Date(od)); rok * 12 + miesiac <= koniec.rok * 12 + koniec.miesiac; miesiac === 12 ? ((miesiac = 1), rok++) : miesiac++) {
    miesiace.push({ rok, miesiac, nowe: 0, odpowiedziane: 0 })
  }
  for (const s of sprawy) {
    const d = dzisWarszawa(new Date(s.poczatek))
    const m = miesiace.find((x) => x.rok === d.rok && x.miesiac === d.miesiac)
    if (!m) continue
    m.nowe++
    if (s.pierwszaOdpowiedz !== null) m.odpowiedziane++
  }
  const osoby = new Map<string | null, number>()
  for (const s of sprawy) if (s.status === 'do-odpowiedzi' || s.status === 'w-toku') osoby.set(s.przypisana, (osoby.get(s.przypisana) ?? 0) + 1)
  return {
    razem: zlicz(sprawy, teraz),
    kategorie: KATEGORIE_SPRAW.map((kategoria) => ({ kategoria, ...zlicz(sprawy.filter((s) => s.kategoria === kategoria), teraz) })).filter((w) => w.nowe > 0),
    miesiace,
    obciazenie: [...osoby].map(([osoba, ile]) => ({ osoba, ile })).sort((a, b) => b.ile - a.ile),
  }
}

/** Arkusz dla Excela: średnik i przecinek dziesiętny, jak w polskich ustawieniach. Same liczby, bez danych osobowych. */
export function csvStatystyk(s: StatystykiSkrzynki, nazwy: Record<Kategoria, string>): string {
  const l = (x: number | null) => (x === null ? '' : String(x).replace('.', ','))
  const wiersz = (nazwa: string, w: Omit<WierszKategorii, 'kategoria'>) =>
    [nazwa, w.nowe, w.odpowiedziane, l(w.srednia), l(w.mediana), l(w.p90), l(w.wTerminie)].join(';')
  return [
    'Kategoria;Nowe;Z odpowiedzią;Średnio dni;Mediana dni;9 na 10 do;W terminie %',
    ...s.kategorie.map((k) => wiersz(nazwy[k.kategoria], k)),
    wiersz('Razem', s.razem),
    '',
    'Miesiąc;Nowe;Z odpowiedzią',
    ...s.miesiace.map((m) => `${m.rok}-${String(m.miesiac).padStart(2, '0')};${m.nowe};${m.odpowiedziane}`),
  ].join('\r\n')
}
