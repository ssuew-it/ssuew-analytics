import { unstable_cache } from 'next/cache'
import { ORGANIZACJA } from '@/lib/it/dokumentacja'
import { projektZTytulu, type AwariaIt } from '@/lib/it/model'
import { sprawdzCzasy, type CzasyStron } from './puls'

export interface Pomiary {
  awarie: AwariaIt[]
  sprawdzono: number | null
  /** Czasy odpowiedzi; `null` - strażnik ich jeszcze nie zapisał. */
  czasy: CzasyStron | null
}

async function github<T>(sciezka: string): Promise<T> {
  // Repozytorium jest publiczne, więc token tylko podnosi limit zapytań.
  const token = process.env.GITHUB_ODCZYT?.trim()
  const res = await fetch(`https://api.github.com/repos/${ORGANIZACJA}/.github${sciezka}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'deck', ...(token && { Authorization: `Bearer ${token}` }) },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${sciezka}`)
  return res.json() as Promise<T>
}

type Zgloszenie = { number: number; title: string; html_url: string; created_at: string; closed_at: string | null; pull_request?: unknown }

/** Prosto z GitHuba, bez pamięci - alarm nie może czekać na odświeżenie. */
export async function czytajAwarie(): Promise<AwariaIt[]> {
  const zgloszenia = await github<Zgloszenie[]>('/issues?labels=awaria&state=all&per_page=100')
  return zgloszenia.filter((z) => !z.pull_request).map((z) => ({ projekt: projektZTytulu(z.title), nr: z.number, url: z.html_url, od: Date.parse(z.created_at), do: z.closed_at ? Date.parse(z.closed_at) : null }))
}

async function czytajCzasy(): Promise<CzasyStron | null> {
  const res = await fetch(`https://raw.githubusercontent.com/${ORGANIZACJA}/.github/pomiary/pomiary.json`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GitHub ${res.status}: pomiary.json`)
  return sprawdzCzasy(await res.json())
}

async function pobierz(): Promise<Pomiary> {
  const [awarie, przebiegi, czasy] = await Promise.all([
    czytajAwarie(),
    // Tylko gałąź główna i udane: przebieg przy PR niczego nie zapisuje.
    github<{ workflow_runs: { updated_at: string }[] }>('/actions/workflows/straznik.yml/runs?branch=main&status=success&per_page=1'),
    // Bez czasów strona statusu nadal mówi to, co najważniejsze.
    czytajCzasy().catch((e) => {
      console.error('[status] czasy:', e)
      return null
    }),
  ])
  const ostatni = przebiegi.workflow_runs[0]?.updated_at
  return {
    awarie,
    sprawdzono: ostatni ? Date.parse(ostatni) : null,
    czasy,
  }
}

const OKNO_MS = 300_000
const zapamietane = unstable_cache((_okno: number) => pobierz(), ['status-pomiary', '2'], { revalidate: 600 })

/**
 * Numer okna w kluczu: po dłuższej przerwie pamięć oddałaby najpierw stary
 * wynik, a na stronie statusu stary wynik to nieprawda.
 */
export const czytajPomiary = (teraz: number) => zapamietane(Math.floor(teraz / OKNO_MS))
