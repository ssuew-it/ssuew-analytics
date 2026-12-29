export type Testy = 'ok' | 'blad' | 'trwa' | null
export type StanPr = 'szkic' | 'czeka' | 'poprawki' | 'zatwierdzony'

export interface PrIt {
  nr: number
  tytul: string
  url: string
  autor: string
  od: number
  stan: StanPr
  testy: Testy
}

export interface GalazIt {
  nazwa: string
  url: string
  autor: string
  /** Ostatni commit. */
  ostatni: number
  /** Commity, których nie ma na gałęzi głównej; `null` - GitHub nie umiał porównać. */
  wlasne: number | null
  maPr: boolean
}

export interface KartaProjektu {
  opiekun: string
  zastepca: string
  /** Dzień ostatniego przeglądu (RRRR-MM-DD): README, zależności, zmienne, dostęp. */
  przeglad: string | null
  /** Panele i pliki projektu: Supabase, Dysk, arkusze. */
  linki: LinkIt[]
}

export interface LinkIt {
  nazwa: string
  url: string
}

/** Zgłoszenie z etykietą „awaria” - zakłada je i zamyka strażnik w `ssuew-it/.github`. */
export interface AwariaIt {
  projekt: string
  nr: number
  url: string
  od: number
  /** `null` - trwa. */
  do: number | null
}

export interface ZmianaIt {
  id: string
  opis: string
  kiedy: number
  autor: string
}

export interface RepoIt {
  nazwa: string
  url: string
  strona: string | null
  /** Projekt na Vercelu, z adresu ostatniego wdrożenia - nazwa bywa inna niż repozytorium. */
  vercel: string | null
  /** `main` albo `master`. */
  glowna: string
  /** Ostatni commit na gałęzi głównej. */
  zmiana: number
  /** Zbiorczy wynik kontroli GitHuba na gałęzi głównej: testy (gdzie są) i wdrożenie na Vercelu. */
  testy: Testy
  pr: PrIt[]
  galezie: GalazIt[]
  /** Gałęzi jest więcej, niż pobieramy. */
  uciete: boolean
  /** Otwarte zgłoszenia z etykietą „na-start”. */
  naStart: { nr: number; tytul: string; url: string }[]
  /** Ostatnie commity na gałęzi głównej - z nich powstaje dziennik wdrożeń. */
  zmiany: ZmianaIt[]
  awarie: AwariaIt[]
  karta?: KartaProjektu
}

export interface SprawaIt {
  id: string
  pilnosc: 'pilne' | 'dzis' | 'wkrotce'
  tytul: string
  szczegol: string
  url: string
}

const DZIEN_MS = 86_400_000
/** Zasady zespołu - te same liczby stoją w `lib/it/zasady.ts`. */
export const DNI_NA_SPRAWDZENIE = 2
export const DNI_BEZ_RUCHU = 7
export const DNI_DO_PRZEGLADU = 180

export const ileDni = (od: number, teraz: number) => Math.max(0, Math.floor((teraz - od) / DZIEN_MS))
const dni = (n: number) => (n === 1 ? '1 dzień' : `${n} dni`)

/** Praca, która utknęła: ma własne commity, a nikt nie otworzył PR. */
export const bezPr = (g: GalazIt) => !g.maPr && (g.wlasne ?? 0) > 0

const KOLEJNOSC = { pilne: 0, dzis: 1, wkrotce: 2 }

/** Co w repozytoriach czeka na reakcję. Zasila ekran IT i „Na dziś”. */
export function sprawyIt(repozytoria: RepoIt[], teraz: number): SprawaIt[] {
  return repozytoria
    .flatMap((r) => {
      const wynik: SprawaIt[] = []
      for (const a of r.awarie) {
        if (a.do === null) wynik.push({ id: `awaria:${r.nazwa}:${a.nr}`, pilnosc: 'pilne', tytul: `Nie działa: ${a.projekt}`, szczegol: 'strażnik sprawdza dalej i sam odwoła alarm', url: a.url })
      }
      if (r.testy === 'blad') {
        wynik.push({ id: `testy:${r.nazwa}:${r.zmiana}`, pilnosc: 'pilne', tytul: `${r.nazwa}: kontrole nie przechodzą na ${r.glowna}`, szczegol: 'napraw albo cofnij ostatnią zmianę', url: `${r.url}/commits/${r.glowna}` })
      }
      for (const p of r.pr) {
        const wiek = ileDni(p.od, teraz)
        // Stan w id: odhaczony PR wraca, gdy zmieni się to, co trzeba z nim zrobić.
        const wspolne = { id: `pr:${r.nazwa}:${p.nr}:${p.stan}`, szczegol: `#${p.nr} · ${p.autor} · czeka ${dni(wiek)}`, url: p.url }
        if (p.stan === 'zatwierdzony') wynik.push({ ...wspolne, pilnosc: 'dzis', tytul: `Scal PR w ${r.nazwa}: ${p.tytul}` })
        else if (p.stan === 'czeka' && wiek >= DNI_NA_SPRAWDZENIE) wynik.push({ ...wspolne, pilnosc: 'dzis', tytul: `Sprawdź PR w ${r.nazwa}: ${p.tytul}` })
        else if (p.stan === 'poprawki' && wiek >= DNI_BEZ_RUCHU) wynik.push({ ...wspolne, pilnosc: 'wkrotce', tytul: `PR w ${r.nazwa} czeka na poprawki: ${p.tytul}` })
      }
      for (const g of r.galezie) {
        const wiek = ileDni(g.ostatni, teraz)
        if (!bezPr(g) || wiek < DNI_BEZ_RUCHU) continue
        wynik.push({ id: `galaz:${r.nazwa}:${g.nazwa}:${g.ostatni}`, pilnosc: 'wkrotce', tytul: `Gałąź bez PR w ${r.nazwa}: ${g.nazwa}`, szczegol: `${g.autor} · ostatni commit ${dni(wiek)} temu`, url: g.url })
      }
      const przeglad = r.karta?.przeglad
      const odPrzegladu = przeglad ? ileDni(Date.parse(`${przeglad}T12:00:00Z`), teraz) : 0
      if (odPrzegladu >= DNI_DO_PRZEGLADU) {
        wynik.push({ id: `przeglad:${r.nazwa}:${przeglad}`, pilnosc: 'wkrotce', tytul: `Przejrzyj projekt ${r.nazwa}`, szczegol: `opiekun: ${r.karta?.opiekun || 'brak'} · ostatnio ${dni(odPrzegladu)} temu`, url: r.url })
      }
      return wynik
    })
    .sort((a, b) => KOLEJNOSC[a.pilnosc] - KOLEJNOSC[b.pilnosc])
}

/** Strażnik tytułuje zgłoszenia „Nie działa: nazwa-projektu”. */
export const projektZTytulu = (tytul: string) => tytul.replace(/^Nie działa:\s*/, '')

type AutorCommita = { name: string | null; user: { login: string } | null } | null
const autor = (a: AutorCommita) => a?.user?.login ?? a?.name ?? 'nieznany'

type Zbiorczy = { statusCheckRollup: { state: string } | null } | null
/** Kształt odpowiedzi GraphQL - patrz `ZAPYTANIE` w `lib/it/dane.ts`. */
export interface SuroweRepo {
  name: string
  url: string
  homepageUrl: string | null
  isArchived: boolean
  pushedAt: string
  defaultBranchRef: { name: string; target: (Zbiorczy & { status?: { contexts: { context: string; targetUrl: string | null }[] } | null; committedDate?: string; history?: { nodes: { oid: string; message: string; committedDate: string; author: AutorCommita }[] } }) | null } | null
  issues?: { nodes: { number: number; title: string; url: string }[] }
  awarie?: { nodes: { number: number; title: string; url: string; createdAt: string; closedAt: string | null }[] }
  pullRequests: {
    nodes: {
      number: number; title: string; url: string; createdAt: string; isDraft: boolean; reviewDecision: string | null
      author: { login: string } | null
      commits: { nodes: { commit: Zbiorczy }[] }
    }[]
  }
  refs: {
    totalCount: number
    nodes: {
      name: string
      target: { committedDate: string; author: AutorCommita }
      associatedPullRequests: { totalCount: number }
      compare: { behindBy: number } | null
    }[]
  } | null
}

function testy(c: Zbiorczy | undefined): Testy {
  const s = c?.statusCheckRollup?.state
  if (!s) return null
  return s === 'SUCCESS' ? 'ok' : s === 'FAILURE' || s === 'ERROR' ? 'blad' : 'trwa'
}

const stanPr = (szkic: boolean, decyzja: string | null): StanPr =>
  szkic ? 'szkic' : decyzja === 'APPROVED' ? 'zatwierdzony' : decyzja === 'CHANGES_REQUESTED' ? 'poprawki' : 'czeka'

/** Adres wdrożenia bez jego numeru to strona projektu. */
const projektVercela = (adres?: string | null) => /^https:\/\/vercel\.com\/[\w-]+\/[\w.-]+(?=\/)/.exec(adres ?? '')?.[0] ?? null

const adresGalezi = (repo: string, nazwa: string) => `${repo}/tree/${nazwa.split('/').map(encodeURIComponent).join('/')}`

export function naRepozytoria(surowe: SuroweRepo[]): RepoIt[] {
  return surowe.filter((r) => !r.isArchived).map((r) => {
    const glowna = r.defaultBranchRef?.name ?? 'main'
    const refs = r.refs?.nodes ?? []
    return {
      nazwa: r.name,
      url: r.url,
      strona: r.homepageUrl || null,
      vercel: projektVercela(r.defaultBranchRef?.target?.status?.contexts.find((c) => c.context === 'Vercel')?.targetUrl),
      glowna,
      zmiana: Date.parse(r.defaultBranchRef?.target?.committedDate ?? r.pushedAt),
      testy: testy(r.defaultBranchRef?.target),
      pr: r.pullRequests.nodes.map((p) => ({
        nr: p.number, tytul: p.title, url: p.url, autor: p.author?.login ?? 'nieznany', od: Date.parse(p.createdAt),
        stan: stanPr(p.isDraft, p.reviewDecision), testy: testy(p.commits.nodes[0]?.commit),
      })),
      galezie: refs.filter((g) => g.name !== glowna).map((g) => ({
        nazwa: g.name,
        url: adresGalezi(r.url, g.name),
        autor: autor(g.target.author),
        ostatni: Date.parse(g.target.committedDate),
        wlasne: g.compare?.behindBy ?? null,
        maPr: g.associatedPullRequests.totalCount > 0,
      })),
      uciete: (r.refs?.totalCount ?? 0) > refs.length,
      naStart: (r.issues?.nodes ?? []).map((i) => ({ nr: i.number, tytul: i.title, url: i.url })),
      awarie: (r.awarie?.nodes ?? []).map((a) => ({ projekt: projektZTytulu(a.title), nr: a.number, url: a.url, od: Date.parse(a.createdAt), do: a.closedAt ? Date.parse(a.closedAt) : null })),
      zmiany: (r.defaultBranchRef?.target?.history?.nodes ?? []).map((c) => ({ id: c.oid, opis: c.message.split('\n', 1)[0], kiedy: Date.parse(c.committedDate), autor: autor(c.author) })),
    }
  })
}
