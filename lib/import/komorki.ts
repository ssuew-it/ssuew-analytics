import type { Sezon } from '@/types'

/** Do porównań: bez wielkości liter, ogonków i podwójnych spacji. */
export const norm = (s: string) =>
  s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`´]/g, "'").replace(/[\s\u00a0\u202f]+/g, ' ').trim()

/**
 * Zamienia wklejony tekst na komórki. Excel i Arkusze Google wklejają kolumny
 * rozdzielone tabulatorem, a komórkę z enterem w środku - w cudzysłowie. Bez
 * tabulatorów próbujemy średnika, a na końcu „nazwa liczba” przepisane ręcznie.
 */
export function rozbijTabele(tekst: string): string[][] {
  const t = tekst.replace(/\r\n?/g, '\n')
  const sep = t.includes('\t') ? '\t' : t.includes(';') ? ';' : null
  if (!sep) return t.split('\n').map((l) => recznie(l.trim()))
  const wynik: string[][] = [[]]
  let komorka = ''
  let cytat = false
  const zamknij = () => { wynik[wynik.length - 1].push(komorka.trim()); komorka = '' }
  for (let i = 0; i < t.length; i++) {
    const z = t[i]
    if (cytat) {
      if (z !== '"') komorka += z
      else if (t[i + 1] === '"') { komorka += '"'; i++ } else cytat = false
    } else if (z === '"' && komorka === '') cytat = true
    else if (z === sep) zamknij()
    else if (z === '\n') { zamknij(); wynik.push([]) } else komorka += z
  }
  zamknij()
  return wynik
}

/** „JWK 2025: 52” → [„JWK 2025”, „52”]. Sam rok na końcu to część nazwy, nie wartość. */
function recznie(linia: string): string[] {
  const m = /^(.*?[^\d\s.,:=-].*?|.*\D.*?)\s*[:=]?\s+(?:-\s+)?(\d[\d\s.,]*)$/.exec(linia)
  if (!m) return [linia]
  const wartosc = m[2].trim()
  // „JWK 2025 52” - liczba po roku jest osobną wartością.
  const zRokiem = /^(20\d\d)\s+(\d[\d\s.,]*)$/.exec(wartosc)
  if (zRokiem) return [`${m[1].trim()} ${zRokiem[1]}`, zRokiem[2]]
  if (/^20\d\d$/.test(wartosc) && !/[:=]\s*20\d\d$/.test(linia)) return [linia]
  return [m[1].replace(/[\s:=-]+$/, ''), wartosc]
}

/** „1 234,50 zł” → 1234.5; tekst, „n/a” i błędy Excela → `null`. */
export function naLiczbe(s: string): number | null {
  const c = s.replace(/[\s\u00a0\u202f]/g, '').replace(/(zł|pln|%)$/i, '')
  if (!/^-?\d[\d.,]*$/.test(c)) return null
  const kropka = c.lastIndexOf('.')
  const przecinek = c.lastIndexOf(',')
  // Gdy są oba, dziesiętny jest ten dalej; drugi rozdziela tysiące.
  const bez = kropka >= 0 && przecinek >= 0 ? (przecinek > kropka ? c.replace(/\./g, '') : c.replace(/,/g, '')) : c
  const n = Number(bez.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const pelnyRok = (r: string) => (r.length === 2 ? 2000 + Number(r) : Number(r))

/** „J'25”, „J25”, „Rekrutacja Jesienna 25”, „Wiosna 2026”. */
export function naEdycje(s: string): { edycja: string; sezon: Sezon; rok: number } | null {
  const m = /(?:^|\s)(j|w|jesien\w*|wios\w*)\s*'?\s*(20\d\d|\d\d)$/.exec(norm(s))
  if (!m) return null
  const sezon: Sezon = m[1][0] === 'j' ? 'jesien' : 'wiosna'
  const rok = pelnyRok(m[2])
  return { edycja: `${sezon === 'jesien' ? 'J' : 'W'}'${String(rok).slice(2)}`, sezon, rok }
}

export const ZLA_EDYCJA = "Edycja to sezon i rok, np. J'27 albo W'28."

/** Rok akademicki: „2025/2026”, „2025/26”, „25/26” albo „2526” z nagłówków arkusza KPI. */
export function naOkres(s: string): string | null {
  const m = /^(20\d\d|\d\d)\s*[/-]\s*(20\d\d|\d\d)$/.exec(s.trim()) ?? /^(\d\d)(\d\d)$/.exec(s.trim())
  if (!m) return null
  const [a, b] = [pelnyRok(m[1]), pelnyRok(m[2])]
  return b === a + 1 ? `${a}/${b}` : null
}

export const przesunOkres = (okres: string, o: number) => {
  const r = Number(okres.slice(0, 4)) + o
  return `${r}/${r + 1}`
}

export const MIESIACE = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień']
const MIESIACE_NORM = MIESIACE.map(norm)

export interface MiesiacKomorki {
  miesiac: number
  rok: number | null
}

/** Nazwa miesiąca z rokiem albo bez; także data, na którą Excel zamienia „maj 2025”. */
export function naMiesiac(s: string): MiesiacKomorki | null {
  const n = norm(s)
  const slownie = /^([a-z]+)[\s.-]*(20\d\d|\d\d)?$/.exec(n)
  if (slownie) {
    const i = MIESIACE_NORM.findIndex((m) => m === slownie[1] || (slownie[1].length === 3 && m.startsWith(slownie[1])))
    if (i >= 0) return { miesiac: i + 1, rok: slownie[2] ? pelnyRok(slownie[2]) : null }
  }
  const data = /^(20\d\d)-(\d\d)-01(?:\s.*)?$/.exec(n)
  if (data) return { miesiac: Number(data[2]), rok: Number(data[1]) }
  const polska = /^0?1\.(\d\d)\.(20\d\d)$/.exec(n)
  if (polska) return { miesiac: Number(polska[1]), rok: Number(polska[2]) }
  return null
}

/** Rok akademicki, do którego należy miesiąc: od października nowy. */
export const okresMiesiaca = (miesiac: number, rok: number) => (miesiac >= 10 ? `${rok}/${rok + 1}` : `${rok - 1}/${rok}`)

/** Najwyżej jedna zmieniona, dodana albo zgubiona litera. */
export function jednaLiterowka(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  let j = 0
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++
  return Math.max(a.length, b.length) - i - j <= 1
}
