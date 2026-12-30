import { krotkaNazwa } from '@/lib/status/uslugi'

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
  /** Ostatni commit - po nim poznajemy, że opis PR jest nieaktualny. */
  sha?: string
  rozmiar?: { pliki: number; plus: number; minus: number }
}

/** Niedawno zamknięte - po nich tablica wie, co scalono, a panel, które gałęzie są zbędne. */
export interface ZamknietyPr {
  url: string
  tytul: string
  scalony: boolean
  galaz: string
  sha: string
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
  /** Scalona metodą „squash”: commity są inne niż na głównej, choć zmiana już tam jest. */
  scalona?: boolean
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
  zamkniete?: ZamknietyPr[]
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
export const bezPr = (g: GalazIt) => !g.maPr && !g.scalona && (g.wlasne ?? 0) > 0

/** Gałęzie, na których zapisują automaty - to nie jest praca do scalenia. */
const TECHNICZNE = new Set(['pomiary', 'gh-pages'])

/** Praca z tej gałęzi jest już na głównej, więc gałąź tylko zaśmieca listę. */
export const doUsuniecia = (g: GalazIt) => !g.maPr && (g.wlasne === 0 || g.scalona === true)

const KOLEJNOSC = { pilne: 0, dzis: 1, wkrotce: 2 }

/** Jedna rzecz, która czeka w którymś systemie. Ekran pokazuje `projekt` logotypem i nazwą. */
export interface PozycjaKolejki extends SprawaIt {
  rodzaj: 'awaria' | 'testy' | 'pr' | 'galaz' | 'przeglad'
  projekt: string
  /** Sam tytuł, bez nazwy systemu. */
  nazwa: string
  /** Co trzeba zrobić. */
  co: string
  od: number
  pr?: PrIt
  /** Przekroczyło termin z zasad zespołu - dopiero wtedy trafia do „Na dziś” i maili. */
  zalega: boolean
}

/** Wszystko, co czeka na człowieka. Świeży PR też, bo liczba bez niego na liście tylko myli. */
export function kolejkaIt(repozytoria: RepoIt[], teraz: number): PozycjaKolejki[] {
  return repozytoria
    .flatMap((r) => {
      const wynik: PozycjaKolejki[] = []
      const system = krotkaNazwa(r.nazwa)
      for (const a of r.awarie) {
        if (a.do !== null) continue
        wynik.push({ id: `awaria:${r.nazwa}:${a.nr}`, rodzaj: 'awaria', projekt: a.projekt, pilnosc: 'pilne', nazwa: 'Strona nie działa', co: 'strażnik sprawdza dalej i sam odwoła alarm', od: a.od, zalega: true, tytul: `Nie działa: ${krotkaNazwa(a.projekt)}`, szczegol: 'strażnik sprawdza dalej i sam odwoła alarm', url: a.url })
      }
      if (r.testy === 'blad') {
        wynik.push({ id: `testy:${r.nazwa}:${r.zmiana}`, rodzaj: 'testy', projekt: r.nazwa, pilnosc: 'pilne', nazwa: `Kontrole nie przechodzą na ${r.glowna}`, co: 'napraw albo cofnij ostatnią zmianę', od: r.zmiana, zalega: true, tytul: `${system}: kontrole nie przechodzą na ${r.glowna}`, szczegol: 'napraw albo cofnij ostatnią zmianę', url: `${r.url}/commits/${r.glowna}` })
      }
      for (const p of r.pr) {
        if (p.stan === 'szkic') continue
        const wiek = ileDni(p.od, teraz)
        const [co, tytul, zalega, pilnosc] = p.stan === 'zatwierdzony'
          ? ['do scalenia', `Scal PR w ${system}: ${p.tytul}`, true, 'dzis'] as const
          : p.stan === 'czeka'
            ? ['do sprawdzenia', `Sprawdź PR w ${system}: ${p.tytul}`, wiek >= DNI_NA_SPRAWDZENIE, 'dzis'] as const
            : ['autor nanosi poprawki', `PR w ${system} czeka na poprawki: ${p.tytul}`, wiek >= DNI_BEZ_RUCHU, 'wkrotce'] as const
        // Stan w id: odhaczony PR wraca, gdy zmieni się to, co trzeba z nim zrobić.
        wynik.push({ id: `pr:${r.nazwa}:${p.nr}:${p.stan}`, rodzaj: 'pr', projekt: r.nazwa, pilnosc, nazwa: p.tytul, co, od: p.od, pr: p, zalega, tytul, szczegol: `#${p.nr} · ${p.autor} · czeka ${dni(wiek)}`, url: p.url })
      }
      for (const g of r.galezie) {
        const wiek = ileDni(g.ostatni, teraz)
        if (!bezPr(g) || wiek < DNI_BEZ_RUCHU) continue
        wynik.push({ id: `galaz:${r.nazwa}:${g.nazwa}:${g.ostatni}`, rodzaj: 'galaz', projekt: r.nazwa, pilnosc: 'wkrotce', nazwa: `Gałąź bez PR: ${g.nazwa}`, co: 'otwórz PR albo usuń gałąź', od: g.ostatni, zalega: true, tytul: `Gałąź bez PR w ${system}: ${g.nazwa}`, szczegol: `${g.autor} · ostatni commit ${dni(wiek)} temu`, url: g.url })
      }
      const przeglad = r.karta?.przeglad
      const kiedy = przeglad ? Date.parse(`${przeglad}T12:00:00Z`) : teraz
      if (ileDni(kiedy, teraz) >= DNI_DO_PRZEGLADU) {
        const szczegol = `opiekun: ${r.karta?.opiekun || 'brak'} · ostatnio ${dni(ileDni(kiedy, teraz))} temu`
        wynik.push({ id: `przeglad:${r.nazwa}:${przeglad}`, rodzaj: 'przeglad', projekt: r.nazwa, pilnosc: 'wkrotce', nazwa: 'Czas na przegląd projektu', co: szczegol, od: kiedy, zalega: true, tytul: `Przejrzyj projekt ${system}`, szczegol, url: r.url })
      }
      return wynik
    })
    .sort((a, b) => KOLEJNOSC[a.pilnosc] - KOLEJNOSC[b.pilnosc] || a.od - b.od)
}

/** Zaległości do „Na dziś”, poniedziałkowej odprawy i maili - tam nie ma logotypu, więc nazwa systemu stoi w tytule. */
export const sprawyIt = (repozytoria: RepoIt[], teraz: number): SprawaIt[] =>
  kolejkaIt(repozytoria, teraz).filter((p) => p.zalega).map(({ id, pilnosc, tytul, szczegol, url }) => ({ id, pilnosc, tytul, szczegol, url }))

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
      headRefOid?: string; changedFiles?: number; additions?: number; deletions?: number
      commits: { nodes: { commit: Zbiorczy }[] }
    }[]
  }
  zamkniete?: { nodes: { url: string; title: string; state: string; headRefName: string; headRefOid: string }[] }
  refs: {
    totalCount: number
    nodes: {
      name: string
      target: { oid?: string; committedDate: string; author: AutorCommita }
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
    const zamkniete = (r.zamkniete?.nodes ?? []).map((p): ZamknietyPr => ({ url: p.url, tytul: p.title, scalony: p.state === 'MERGED', galaz: p.headRefName, sha: p.headRefOid }))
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
        ...(p.headRefOid && { sha: p.headRefOid }),
        ...(p.changedFiles !== undefined && { rozmiar: { pliki: p.changedFiles, plus: p.additions ?? 0, minus: p.deletions ?? 0 } }),
      })),
      zamkniete,
      galezie: refs.filter((g) => g.name !== glowna && !TECHNICZNE.has(g.name)).map((g) => ({
        nazwa: g.name,
        url: adresGalezi(r.url, g.name),
        autor: autor(g.target.author),
        ostatni: Date.parse(g.target.committedDate),
        wlasne: g.compare?.behindBy ?? null,
        maPr: g.associatedPullRequests.totalCount > 0,
        // Ten sam ostatni commit co w scalonym PR: od scalenia nikt nic nie dopisał.
        ...(zamkniete.some((p) => p.scalony && p.galaz === g.name && p.sha === g.target.oid) && { scalona: true }),
      })),
      uciete: (r.refs?.totalCount ?? 0) > refs.length,
      naStart: (r.issues?.nodes ?? []).map((i) => ({ nr: i.number, tytul: i.title, url: i.url })),
      awarie: (r.awarie?.nodes ?? []).map((a) => ({ projekt: projektZTytulu(a.title), nr: a.number, url: a.url, od: Date.parse(a.createdAt), do: a.closedAt ? Date.parse(a.closedAt) : null })),
      zmiany: (r.defaultBranchRef?.target?.history?.nodes ?? []).map((c) => ({ id: c.oid, opis: c.message.split('\n', 1)[0], kiedy: Date.parse(c.committedDate), autor: autor(c.author) })),
    }
  })
}
