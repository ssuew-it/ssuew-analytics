/** Plik `pomiary.json`, który strażnik zapisuje na gałęzi `pomiary`. Czasy w ms; `null` to awaria. */
export interface CzasyStron {
  doba: Record<string, [number, number | null][]>
  dni: Record<string, Record<string, number>>
}
export interface Puls {
  /** Mediana ostatnich pomiarów, żeby jedno czknięcie sieci nie robiło alarmu. */
  ms: number
  /** Zwykły czas tej strony; `null` - za mało pomiarów, żeby porównywać. */
  typowo: number | null
  zwalnia: boolean
}

const GODZINA_MS = 3_600_000
const OSTATNIE = 3
const MIN_PROB = 8
const DNI_WZORCA = 14
const MIN_DNI = 3
/** Dwa razy wolniej to za mało, gdy strona odpowiada w 200 ms - liczy się też odczuwalna różnica. */
const ILE_RAZY = 2
const ROZNICA_MS = 700

const mediana = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]

export function pulsStrony(czasy: CzasyStron | null, id: string, teraz: number): Puls | null {
  const udane = (czasy?.doba[id] ?? []).filter((p): p is [number, number] => p[1] !== null)
  const swieze = udane.filter(([t]) => teraz - t < GODZINA_MS).slice(-OSTATNIE)
  if (!swieze.length) return null
  const ms = mediana(swieze.map((p) => p[1]))
  const dzis = new Date(teraz).toISOString().slice(0, 10)
  const dni = Object.entries(czasy?.dni[id] ?? {}).filter(([d]) => d < dzis).sort().slice(-DNI_WZORCA).map((d) => d[1])
  const wczesniej = udane.slice(0, -swieze.length).map((p) => p[1])
  const typowo = dni.length >= MIN_DNI ? mediana(dni) : wczesniej.length >= MIN_PROB ? mediana(wczesniej) : null
  // Jeden świeży pomiar to za mało, żeby mówić o zwolnieniu.
  const zwalnia = typowo !== null && swieze.length > 1 && ms > typowo * ILE_RAZY && ms - typowo > ROZNICA_MS
  return { ms, typowo, zwalnia }
}

/** Ile sekund trwa jedno uderzenie na mapie: szybka strona bije szybko, wolna wolno. */
export const okresPulsu = (ms: number) => Number(Math.min(6, 1.2 + ms / 700).toFixed(1))

export const czasOdpowiedzi = (ms: number) => `${(Math.max(100, ms) / 1000).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`

/** Plik jest publiczny i pisany przez automat, ale zły kształt nie może położyć strony statusu. */
export function sprawdzCzasy(x: unknown): CzasyStron | null {
  const c = x as Partial<CzasyStron> | null
  if (typeof c?.doba !== 'object' || !c.doba || typeof c.dni !== 'object' || !c.dni) return null
  return Object.values(c.doba).every(Array.isArray) ? { doba: c.doba, dni: c.dni } : null
}
