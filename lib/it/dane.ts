import { unstable_cache } from 'next/cache'
import { ORGANIZACJA } from './dokumentacja'
import { naRepozytoria, type RepoIt, type SuroweRepo } from './model'

/**
 * Cały stan organizacji jednym zapytaniem. `compare(headRef: "HEAD")` liczy od
 * strony gałęzi, więc `behindBy` to commity, których brakuje na głównej.
 */
const ZAPYTANIE = `query($org: String!) { organization(login: $org) { repositories(first: 50, orderBy: {field: PUSHED_AT, direction: DESC}) { nodes {
  name url homepageUrl isArchived pushedAt
  defaultBranchRef { name target { ... on Commit {
    committedDate statusCheckRollup { state } status { contexts { context targetUrl } }
    # message, nie messageHeadline: nagłówek GitHub ucina po 72 znakach.
    history(first: 30) { nodes { oid message committedDate author { name user { login } } } }
  } } }
  issues(states: OPEN, labels: ["na-start"], first: 10) { nodes { number title url } }
  awarie: issues(labels: ["awaria"], first: 20, orderBy: {field: CREATED_AT, direction: DESC}) { nodes { number title url createdAt closedAt } }
  pullRequests(states: OPEN, first: 20, orderBy: {field: CREATED_AT, direction: ASC}) { nodes {
    number title url createdAt isDraft reviewDecision author { login } headRefOid changedFiles additions deletions
    commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
  } }
  zamkniete: pullRequests(states: [MERGED, CLOSED], first: 20, orderBy: {field: UPDATED_AT, direction: DESC}) { nodes { url title state headRefName headRefOid } }
  refs(refPrefix: "refs/heads/", first: 60) { totalCount nodes {
    name target { ... on Commit { oid committedDate author { name user { login } } } }
    associatedPullRequests(states: OPEN, first: 1) { totalCount }
    compare(headRef: "HEAD") { behindBy }
  } }
} } } }`

export const itPodlaczone = () => Boolean(process.env.GITHUB_ODCZYT?.trim())

async function pobierz(): Promise<RepoIt[]> {
  const token = process.env.GITHUB_ODCZYT?.trim()
  if (!token) throw new Error('Brak GITHUB_ODCZYT')
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'deck' },
    body: JSON.stringify({ query: ZAPYTANIE, variables: { org: ORGANIZACJA } }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  const d = (await res.json().catch(() => ({}))) as {
    message?: string
    errors?: { message: string }[]
    data?: { organization: { repositories: { nodes: SuroweRepo[] } } | null }
  }
  const lista = d.data?.organization?.repositories.nodes
  // Pojedyncze nieudane porównanie gałęzi też daje `errors` - reszta danych jest wtedy dobra.
  if (!res.ok || !lista) throw new Error(`GitHub ${res.status}: ${d.errors?.[0]?.message ?? d.message ?? 'brak danych'}`)
  return naRepozytoria(lista)
}

/** Pięć minut pamięci: z listy korzysta też kokpit przy każdym wejściu. Zmiana kształtu `RepoIt` = nowy numer, bo pamięć przeżywa wdrożenie. */
export const czytajRepozytoria = unstable_cache(pobierz, ['it-repozytoria', '4'], { revalidate: 300 })
