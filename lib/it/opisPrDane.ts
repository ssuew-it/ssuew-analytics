import { FieldValue } from 'firebase-admin/firestore'
import { BladAsystenta } from '@/lib/asystent/gemini'
import { modelPodlaczony, zapytajModel } from '@/lib/asystent/model'
import { zespolItRef } from '@/lib/firebase/admin'
import { ORGANIZACJA } from './dokumentacja'
import type { RepoIt } from './model'
import { INSTRUKCJA_OPISU, SCHEMAT_OPISU, naOpis, pytanieOPr, type OpisPr, type PlikPr } from './opisPr'

/** Klucz to adres PR; `sha` mówi, dla której wersji zmian opis powstał. */
export type OpisyPr = Record<string, OpisPr & { sha: string }>
/** Na jeden obieg budzika: reszta poczeka kwadrans, a darmowy limit zostanie dla odprawy. */
const NA_OBIEG = 2

export async function czytajOpisy(): Promise<OpisyPr> {
  const dane = (await zespolItRef('opisy').get()).data() ?? {}
  return Object.fromEntries(Object.entries(dane).flatMap(([url, x]) => {
    const opis = naOpis(x)
    const sha = (x as { sha?: unknown } | null)?.sha
    return opis && typeof sha === 'string' ? [[url, { ...opis, sha }]] : []
  }))
}

async function github<T>(sciezka: string): Promise<T> {
  const token = process.env.GITHUB_ODCZYT?.trim()
  const res = await fetch(`https://api.github.com/repos/${ORGANIZACJA}/${sciezka}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'deck', ...(token && { Authorization: `Bearer ${token}` }) },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`GitHub ${res.status}`)
  return (await res.json()) as T
}

/** Pyta model i zapisuje opis. Rzuca `BladAsystenta` albo błąd GitHuba. */
export async function opiszPr(repo: string, nr: number): Promise<OpisPr & { sha: string }> {
  const [pr, pliki] = await Promise.all([
    github<{ title: string; body: string | null; html_url: string; head: { sha: string } }>(`${repo}/pulls/${nr}`),
    github<PlikPr[]>(`${repo}/pulls/${nr}/files?per_page=60`),
  ])
  const { tekst } = await zapytajModel({
    instrukcja: INSTRUKCJA_OPISU,
    wiadomosci: [{ rola: 'user', tekst: pytanieOPr({ tytul: pr.title, opis: pr.body ?? '', pliki }) }],
    schemat: SCHEMAT_OPISU,
    sprawdz: (x) => naOpis(x) !== null,
  })
  let opis: OpisPr | null = null
  try {
    opis = naOpis(JSON.parse(tekst))
  } catch {}
  if (!opis) throw new BladAsystenta('format', 'Opis PR niezgodny ze schematem')
  const zapis = { ...opis, sha: pr.head.sha }
  await zespolItRef('opisy').set({ [pr.html_url]: zapis }, { merge: true })
  return zapis
}

/** Dopisuje brakujące i nieaktualne opisy, usuwa opisy zamkniętych PR-ów. Nigdy nie rzuca przez model. */
export async function dopilnujOpisow(repozytoria: RepoIt[]): Promise<void> {
  const opisy = await czytajOpisy()
  const otwarte = repozytoria.flatMap((r) => r.pr.map((p) => ({ ...p, repo: r.nazwa })))
  const zbedne = Object.keys(opisy).filter((url) => !otwarte.some((p) => p.url === url))
  if (zbedne.length) await zespolItRef('opisy').set(Object.fromEntries(zbedne.map((u) => [u, FieldValue.delete()])), { merge: true })
  if (!modelPodlaczony()) return
  const brakuje = otwarte.filter((p) => p.stan !== 'szkic' && p.sha && opisy[p.url]?.sha !== p.sha).slice(0, NA_OBIEG)
  for (const p of brakuje) {
    try {
      await opiszPr(p.repo, p.nr)
    } catch (e) {
      console.error(`[it] opis PR ${p.repo}#${p.nr}:`, e)
      // Limit albo zły klucz: następny PR dostałby tę samą odmowę.
      return
    }
  }
}
