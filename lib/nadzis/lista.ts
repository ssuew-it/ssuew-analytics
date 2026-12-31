import type { DaneArkusza, StanPlanera } from '@/lib/asystent/dane'
import { odmiana } from '@/lib/asystent/fakty'
import { najblizsze } from '@/lib/dziennik/terminy'
import type { Ksiega } from '@/lib/dziennik/typy'
import { nazwaNaboru, poTerminie, terminy } from '@/lib/nabory/nabory'
import { serieZWierszy } from '@/lib/kpi/serie'
import { planDnia } from '@/lib/orbita/zapas'
import type { Zadanie } from '@/lib/orbita/typy'
import { kolizjeWMiesiacu } from '@/lib/planer/kolizje'
import { adresMiesiaca } from '@/lib/planer/semestry'
import { dniMiedzy, naIso, porownajDaty, przesunDate, zIso, type Data } from '@/lib/planer/trwanie'
import { sprawyIt, type RepoIt, type SprawaIt } from '@/lib/it/model'
import type { StanKopii } from '@/lib/kopia/kopia'
import type { SygnalySkrzynki } from '@/lib/skrzynka/sygnaly'
import { adresSprawy, type LicznikiSkrzynki } from '@/lib/skrzynka/typy'
import { buildAlerts } from '@/lib/stats'
import type { WynikStrony } from '@/lib/strony/model'

export type ObszarNaDzis = 'system' | 'skrzynka' | 'orbita' | 'dziennik' | 'planer' | 'analityka' | 'strony' | 'it'
export type Pilnosc = 'pilne' | 'dzis' | 'wkrotce'

/** Jedna rzecz do zrobienia na liście „Na dziś”. */
export interface PozycjaNaDzis {
  /**
   * Stały, dopóki sprawa jest ta sama - po nim pamiętamy „zrobione” i „odłóż”.
   * Zawiera to, co ma sprawę przywrócić (nowa wiadomość, nowy termin).
   */
  id: string
  obszar: ObszarNaDzis
  pilnosc: Pilnosc
  tytul: string
  szczegol?: string
  link: string
}

export interface SkrzynkaNaDzis {
  /** Kiedy ostatnio zabrakło dziennego limitu autozwrotek. */
  limitZwrotek?: number | null
  stan: LicznikiSkrzynki['stan']
  watchWygasa: number | null
  ostatniaSynchronizacja: number | null
  /** Ile spraw po terminie łącznie - `sprawy` to tylko najświeższe z nich. */
  poTerminie: number
  sprawy: { id: string; temat: string; organizacja: string | null; oczekujeOd: number }[]
  sygnaly?: SygnalySkrzynki
}

/** Surowe dane modułów; `null` - źródła nie dało się odczytać. */
export interface ZrodlaNaDzis {
  dzis: Data
  teraz: number
  arkusz: DaneArkusza
  planer: StanPlanera
  skrzynka: SkrzynkaNaDzis | null
  dziennik: Ksiega | null
  orbita: Zadanie[] | null
  strony: WynikStrony[] | null
  kopia?: StanKopii | null
  /** `undefined` - GitHub niepodłączony. */
  it?: RepoIt[] | null
  /** Zgłoszenia z formularza i kończące się dostępy. */
  zespol?: SprawaIt[] | null
}

const DZIEN_MS = 86_400_000
/** Obserwacja Gmaila żyje 7 dni, a cron odnawia ją codziennie - poniżej 2 dni coś nie działa. */
const PROG_OBSERWACJI_MS = 2 * DZIEN_MS
const PROG_SYNCHRONIZACJI_MS = 2 * DZIEN_MS
/** Obowiązkowy termin Dziennika staje się pilny. */
const DNI_PILNE = 3
const DNI_BLISKIE = 7
const DNI_KOLIZJI = 14
/** Kopia powstaje co tydzień; dzień zwłoki to jeszcze jedna próba, dalej coś nie działa. */
const PROG_KOPII_MS = 8 * DZIEN_MS

const dwie = (n: number) => String(n).padStart(2, '0')
const krotka = (d: Data) => `${dwie(d.dzien)}.${dwie(d.miesiac)}`
const dni = (n: number) => (n === 1 ? '1 dzień' : `${n} dni`)

function system(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  const wynik: PozycjaNaDzis[] = []
  const dodaj = (id: string, tytul: string, szczegol: string, link: string) =>
    wynik.push({ id: `system:${id}`, obszar: 'system', pilnosc: 'pilne', tytul, szczegol, link })
  const s = z.skrzynka
  if (s?.stan === 'rozlaczona') {
    dodaj('rozlaczona', 'Skrzynka kontakt@ jest rozłączona', 'połącz ją ponownie, inaczej nowe sprawy nie wpadną', '/skrzynka')
  } else if (s?.stan === 'polaczona') {
    if ((s.watchWygasa ?? 0) < z.teraz + PROG_OBSERWACJI_MS) {
      dodaj('obserwacja', 'Nowa poczta przestaje docierać na bieżąco', 'nie odnawia się obserwacja Gmaila - połącz skrzynkę ponownie', '/skrzynka?ustawienia=1')
    } else if ((s.ostatniaSynchronizacja ?? 0) < z.teraz - PROG_SYNCHRONIZACJI_MS) {
      dodaj('synchronizacja', 'Skrzynka nie synchronizuje się od ponad 2 dni', 'otwórz Skrzynkę i kliknij „Dociągnij”', '/skrzynka')
    }
  }
  if (s?.limitZwrotek && s.limitZwrotek > z.teraz - DZIEN_MS) {
    dodaj(`zwrotki:${naIso(z.dzis)}`, 'Skończył się dzienny limit autozwrotek', 'sprawdź w Skrzynce, czy to nie fala spamu', '/skrzynka?ustawienia=1')
  }
  if (z.kopia?.blad && (z.kopia.kiedy ?? 0) < z.teraz - PROG_KOPII_MS) {
    dodaj(`kopia:${z.kopia.kiedy ?? 0}`, 'Kopia zapasowa D.E.C.K. nie powstaje', z.kopia.blad, '/skrzynka?ustawienia=1')
  }
  const nieodczytane = [
    ...z.arkusz.zawiodly,
    ...(z.planer.ok ? [] : ['Planer']),
    ...(s ? [] : ['Skrzynka']),
    ...(z.dziennik ? [] : ['Dziennik']),
    ...(z.orbita ? [] : ['Orbita']),
    ...(z.strony ? [] : ['Strony']),
    ...(z.zespol === null ? ['Zespół IT (zgłoszenia i dostępy)'] : []),
    ...(z.it === null ? ['Zespół IT (GitHub)'] : []),
  ]
  if (nieodczytane.length) {
    dodaj(`odczyt:${naIso(z.dzis)}`, `Nie udało się odczytać: ${nieodczytane.join(', ')}`, 'lista może być niepełna - odśwież za chwilę', '/')
  }
  return wynik
}

function skrzynka(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  const s = z.skrzynka
  if (!s || s.stan !== 'polaczona') return []
  const wynik: PozycjaNaDzis[] = s.sprawy.map((x) => ({
    // Nowa wiadomość od nich zmienia `oczekujeOd`, więc odhaczona sprawa wraca.
    id: `skrzynka:${x.id}:${x.oczekujeOd}`,
    obszar: 'skrzynka',
    pilnosc: 'pilne',
    tytul: `Odpisz: ${x.temat}`,
    szczegol: [`czeka ${dni(Math.max(1, Math.floor((z.teraz - x.oczekujeOd) / DZIEN_MS)))}`, x.organizacja].filter(Boolean).join(' · '),
    link: adresSprawy(x.id),
  }))
  const g = s.sygnaly
  if (g) {
    const wspolne = { obszar: 'skrzynka', link: '/skrzynka' } as const
    wynik.push(
      ...g.zwroty.map((x): PozycjaNaDzis => ({ ...wspolne, id: `skrzynka:zwrot:${x.id}:${x.od}`, pilnosc: 'pilne', tytul: `Mail nie doszedł: ${x.temat}`, szczegol: 'sprawdź adres i wyślij jeszcze raz', link: adresSprawy(x.id) })),
      ...g.uczelnia.map((x): PozycjaNaDzis => ({ ...wspolne, id: `skrzynka:uczelnia:${x.id}:${x.od}`, pilnosc: 'dzis', tytul: `Odpisz uczelni: ${x.temat}`, szczegol: 'czeka od poprzedniego dnia roboczego', link: adresSprawy(x.id) })),
      ...g.przekazane.map((x): PozycjaNaDzis => ({ ...wspolne, id: `skrzynka:cisza:${x.id}:${x.od}`, pilnosc: 'dzis', tytul: `Zapytaj: ${x.osoba} - ${x.temat}`, szczegol: `w wątku cisza od ${x.dni} dni roboczych`, link: adresSprawy(x.id) })),
    )
    if (g.dopytac > 0) {
      wynik.push({
        ...wspolne,
        id: `skrzynka:dopytac:${g.dopytac}`,
        pilnosc: 'wkrotce',
        tytul: `Bez odpowiedzi od tygodnia: ${odmiana(g.dopytac, ['sprawa', 'sprawy', 'spraw'])}`,
        szczegol: 'zakładka „Czeka na nich” - dopytaj albo zamknij',
      })
    }
  }
  const reszta = s.poTerminie - s.sprawy.length
  if (reszta > 0) {
    wynik.push({
      id: `skrzynka:reszta:${reszta}`,
      obszar: 'skrzynka',
      pilnosc: 'wkrotce',
      tytul: `${odmiana(reszta, ['starsza sprawa', 'starsze sprawy', 'starszych spraw'])} po terminie`,
      szczegol: 'odpisz albo oznacz jako załatwione',
      link: '/skrzynka',
    })
  }
  return wynik
}

function orbita(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  const plan = planDnia(z.orbita ?? [], z.dzis)
  // Podpowiedź to najbliższy etap z zapasem - nie wymaga dziś reakcji.
  if (plan.podpowiedz) return []
  return plan.dzis.map((p) => {
    const e = p.zadanie.etapy[p.etap]
    const termin = p.zadanie.termin ? zIso(p.zadanie.termin) : null
    const kiedy = p.zapas < 0 ? `spóźnione o ${dni(-p.zapas)}` : 'zacznij dziś'
    return {
      id: `orbita:${p.zadanie.id}:${e.id}`,
      obszar: 'orbita',
      pilnosc: p.zapas < 0 ? 'pilne' : 'dzis',
      tytul: `${p.zadanie.tytul}: ${e.nazwa}`,
      szczegol: p.poCzekaniu
        ? `minął czas odpowiedzi${e.czekaNa.length ? `: ${e.czekaNa.join(', ')}` : ''}`
        : [kiedy, termin && `termin ${krotka(termin)}`].filter(Boolean).join(' · '),
      link: '/orbita',
    }
  })
}

function dziennik(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  // Obowiązek przeniesiony do Orbity prowadzi już Orbita - nie liczymy go dwa razy.
  const wOrbicie = new Set((z.orbita ?? []).flatMap((x) => (x.zrodlo?.typ === 'dziennik' && x.zamkniete === null ? [`${x.zrodlo.wpisId}:${x.zrodlo.termin}`] : [])))
  return najblizsze(z.dziennik?.wpisy ?? [], z.dzis).flatMap(({ wpis, termin, trwa }): PozycjaNaDzis[] => {
    const klucz = `${wpis.id}:${naIso(termin)}`
    const za = dniMiedzy(z.dzis, termin) - 1
    if ((!trwa && za > DNI_BLISKIE) || wOrbicie.has(klucz)) return []
    const kiedy = za === 0 ? 'dziś' : za === 1 ? 'jutro' : `za ${dni(za)}`
    return [{
      id: `dziennik:${klucz}`,
      obszar: 'dziennik',
      pilnosc: za <= DNI_PILNE && wpis.obowiazkowe ? 'pilne' : za <= DNI_BLISKIE ? 'dzis' : 'wkrotce',
      tytul: wpis.tytul,
      szczegol: [`termin ${krotka(termin)}, ${kiedy}`, wpis.rozlicza.length && `rozlicza: ${wpis.rozlicza.join(', ')}`].filter(Boolean).join(' · '),
      link: '/dziennik',
    }]
  })
}

function planer(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  const wynik: PozycjaNaDzis[] = []
  const { propozycje, semestrPropozycji, wydarzenia } = z.planer
  if (propozycje > 0) {
    wynik.push({
      id: `planer:propozycje:${semestrPropozycji ?? ''}:${propozycje}`,
      obszar: 'planer',
      pilnosc: 'dzis',
      tytul: `${odmiana(propozycje, ['propozycja', 'propozycje', 'propozycji'])} zarządu do decyzji`,
      link: semestrPropozycji ? `/planer?semestr=${semestrPropozycji}` : '/planer',
    })
  }
  const doDnia = przesunDate(z.dzis, DNI_KOLIZJI - 1)
  const miesiace = [{ m: z.dzis.miesiac, y: z.dzis.rok }]
  if (doDnia.miesiac !== z.dzis.miesiac) miesiace.push({ m: doDnia.miesiac, y: doDnia.rok })
  for (const m of miesiace) {
    const poDniach = [...kolizjeWMiesiacu(wydarzenia, m)].sort(([a], [b]) => a - b)
    for (const [dzien, k] of poDniach) {
      const d = { rok: m.y, miesiac: m.m, dzien }
      if (porownajDaty(d, z.dzis) < 0 || porownajDaty(d, doDnia) > 0) continue
      // Miękkie kolizje (bez godziny) to domysł - widać je w Planerze, tu byłyby szumem.
      const kto = [...k.osoby.filter((o) => o.twarda).map((o) => o.osoba), ...k.sale.map((s) => `sala ${s.sala}`)]
      if (!kto.length) continue
      wynik.push({
        id: `planer:kolizja:${naIso(d)}:${kto.join(',')}`,
        obszar: 'planer',
        pilnosc: 'dzis',
        tytul: `Kolizja ${krotka(d)}: ${kto.join(', ')}`,
        szczegol: 'godziny wydarzeń się nakładają',
        link: adresMiesiaca(m),
      })
    }
  }
  return wynik
}

/** Edycja, której wyniki powinny już być w arkuszu: jesienna od listopada, wiosenna od maja. */
function oczekiwanaEdycja({ rok, miesiac }: Data): { sezon: 'jesien' | 'wiosna'; rok: number } {
  if (miesiac >= 11) return { sezon: 'jesien', rok }
  if (miesiac <= 4) return { sezon: 'jesien', rok: rok - 1 }
  return { sezon: 'wiosna', rok }
}

/** Czego brakuje w danych Analityki. Zakładki, której nie dało się odczytać, nie liczymy jako pustej. */
export function brakiAnalityki(a: DaneArkusza, dzis: Data): string[] {
  const odczytana = (n: string) => !a.zawiodly.includes(n)
  const braki: string[] = []
  if (odczytana('Członkowie') && !a.czlonkowie.length) braki.push('członkowie')
  if (odczytana('Projekty') && !a.projekty.length) braki.push('projekty')
  const e = oczekiwanaEdycja(dzis)
  if (odczytana('Rekrutacje') && !a.rekrutacje.some((r) => r.sezon === e.sezon && r.rok === e.rok)) {
    braki.push(`rekrutacja ${e.sezon === 'jesien' ? 'J' : 'W'}'${String(e.rok).slice(2)}`)
  }
  // Rok akademicki od października; pierwszy miesiąc na zebranie liczb.
  const rokAkademicki = dzis.miesiac >= 11 ? dzis.rok : dzis.rok - 1
  const okres = `${rokAkademicki}/${rokAkademicki + 1}`
  if (odczytana('KPI') && !a.punkty.some((p) => p.okres.includes(okres))) braki.push(`KPI ${okres}`)
  return braki
}

function analityka(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  const wynik: PozycjaNaDzis[] = []
  const braki = brakiAnalityki(z.arkusz, z.dzis)
  if (braki.length) {
    wynik.push({
      id: `analityka:dane:${braki.join(',')}`,
      obszar: 'analityka',
      pilnosc: 'dzis',
      tytul: 'Uzupełnij dane w Analityce',
      szczegol: `brakuje: ${braki.join(', ')}`,
      link: '/analytics/wpis',
    })
  }
  for (const n of (z.arkusz.nabory ?? []).filter((x) => poTerminie(x, z.dzis))) {
    const termin = terminy(n).at(-1)!
    // Termin w identyfikatorze: po przedłużeniu odhaczona sprawa wraca z nowym.
    wynik.push({ id: `analityka:nabor:${n.id}:${termin}`, obszar: 'analityka', pilnosc: 'dzis', tytul: `Nabór po terminie: ${nazwaNaboru(n)}`, szczegol: 'wpisz wynik albo przedłuż', link: '/analytics/nabory' })
  }
  for (const a of buildAlerts(z.arkusz.rekrutacje, z.arkusz.kohorty, serieZWierszy(z.arkusz.punkty))) {
    if (a.severity === 'info') continue
    // Liczby w identyfikatorze: po nowych danych odhaczony alert wraca.
    wynik.push({ id: `analityka:${a.id}:${a.detail}`, obszar: 'analityka', pilnosc: 'wkrotce', tytul: a.title, szczegol: a.detail, link: a.href })
  }
  return wynik
}

function strony(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  return (z.strony ?? []).flatMap((w): PozycjaNaDzis[] => {
    if (!w.ok) {
      return w.sezonowa ? [] : [{ id: `strony:blad:${w.witryna}`, obszar: 'strony', pilnosc: 'wkrotce', tytul: `Brak danych strony ${w.nazwa}`, link: '/strony' }]
    }
    if (!w.dane.alert || w.dane.sezonowa) return []
    const { witryna, nazwa, biezace, poprzednie } = w.dane
    return [{
      // Bez liczb: zmieniają się codziennie i odhaczony spadek wracałby każdego ranka.
      id: `strony:spadek:${witryna}`,
      obszar: 'strony',
      pilnosc: 'wkrotce',
      tytul: `Spadek kliknięć: ${nazwa}`,
      szczegol: `${poprzednie.klikniecia} → ${biezace.klikniecia} w 28 dni`,
      link: '/strony',
    }]
  })
}

const it = (z: ZrodlaNaDzis): PozycjaNaDzis[] =>
  [...(z.zespol ?? []), ...sprawyIt(z.it ?? [], z.teraz)].map(({ id, pilnosc, tytul, szczegol, url }) =>
    // Sprawy z GitHuba otwiera ekran IT - lista „Na dziś” prowadzi tylko wewnątrz D.E.C.K.
    ({ id: `it:${id}`, obszar: 'it', pilnosc, tytul, szczegol, link: url.startsWith('/') ? url : '/it' }))

const KOLEJNOSC: Record<Pilnosc, number> = { pilne: 0, dzis: 1, wkrotce: 2 }

/** Wszystko, co dziś wymaga reakcji, ze wszystkich modułów. Czysta funkcja - bez „zrobione” i „odłóż”. */
export function zbierzNaDzis(z: ZrodlaNaDzis): PozycjaNaDzis[] {
  return [system, skrzynka, orbita, dziennik, planer, analityka, strony, it]
    .flatMap((f) => f(z))
    .sort((a, b) => KOLEJNOSC[a.pilnosc] - KOLEJNOSC[b.pilnosc])
}
