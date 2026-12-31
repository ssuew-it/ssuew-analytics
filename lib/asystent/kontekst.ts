import { STATUSY, bezKoordynatoraZaPierwszym, liczone, nazwaNaboru, przedluzenia, terminy } from '@/lib/nabory/nabory'
import { procentAktywnych } from '@/lib/retencja/utrzymanie'
import { CZLONKOWIE_ZIMA, PRZYJECI, TEAM, ZARZAD, jednaWartosc, obrazKomisji, ostatnieLata, sredniaZebran, sumaWierszy } from '@/lib/kpi/komisje'
import { buildAlerts } from '@/lib/stats'
import { ilorazSerii, ostatniPunkt, serieZWierszy } from '@/lib/kpi/serie'
import { zmianaRr } from '@/lib/format'
import { porownajOkresy } from '@/lib/kpi/serie'
import { edycje, kondycjaEdycji } from '@/lib/projekty/flagi'
import { dzienTygodnia } from '@/lib/planer/daty'
import { kolizjeWMiesiacu } from '@/lib/planer/kolizje'
import { opisCzasu, opisMiejsca, opisOsob, porownajWydarzenia } from '@/lib/planer/opis'
import { dniMiedzy, dniWydarzenia, koniec, poczatek, porownajDaty, przesunDate, type Data } from '@/lib/planer/trwanie'
import { KATEGORIE, type Miesiac, type Wydarzenie } from '@/lib/planer/typy'
import type { StanSesjiWspolnej } from '@/lib/planer/stan'
import type { StatystykiStrony } from '@/lib/strony/model'
import type { ObrazSkrzynki } from '@/lib/skrzynka/typy'
import type { PozycjaDziennikaAsystenta } from '@/lib/dziennik/obraz'
import type { ObrazOrbity } from '@/lib/orbita/obraz'
import type { Czlonek, Kohorta, KpiMetric, Nabor, Projekt, Rekrutacja } from '@/types'

/** Surowe dane całego projektu - to, co serwer i tak umie pobrać. */
export interface DaneProjektu {
  rekrutacje: Rekrutacja[]
  kohorty: Kohorta[]
  punkty: KpiMetric[]
  projekty: Projekt[]
  nabory?: Nabor[]
  czlonkowie: Czlonek[]
  semestr: { id: string; nazwa: string }
  wydarzenia: Wydarzenie[]
  sesja: StanSesjiWspolnej
  sklad: string[]
  propozycje: number
  /** Ustalenia zatwierdzone przez właściciela - asystent traktuje je jak fakty. */
  notatki: string[]
  /** Strony z Search Console, które odpowiedziały - błędne pomijamy, asystent nie zgaduje. */
  strony: StatystykiStrony[]
  /** Skrzynka kontakt@ bez treści maili; `null` - niepołączona albo zawiodła. */
  skrzynka: ObrazSkrzynki | null
  /** Kalendarz pracy Dziennika Stratega w oknie 30 dni; `null` - księgi nie dało się odczytać. */
  dziennik: PozycjaDziennikaAsystenta[] | null
  /** Etapy Orbity na dziś i czekające; `null` - zadań nie dało się odczytać. */
  orbita: ObrazOrbity | null
  /** Działy, których nie dało się odczytać - ich listy są puste, ale to nie zero. */
  braki: string[]
}

/** Te same progi co w alertach (`lib/stats.ts`): zmiana z 2 koordynatorów na 1 to szum, nie „spadek o 50%”. */
const MALA_LICZBA = 10
const MIN_ZMIANA = 3

/** Ile dni Planera widzi asystent. */
export const DNI_PLANERA = 21

const dwie = (n: number) => String(n).padStart(2, '0')
const naTekst = (d: Data) => `${dwie(d.dzien)}.${dwie(d.miesiac)}.${d.rok}`

function kierunek(iloraz: number): string {
  if (!iloraz) return 'brak danych'
  if (iloraz >= 1.05) return 'wzrost'
  if (iloraz <= 0.95) return 'spadek'
  return 'bez zmian'
}

function miesiaceOkna(od: Data, doDnia: Data): Miesiac[] {
  const wynik: Miesiac[] = []
  let m = { m: od.miesiac, y: od.rok }
  while (m.y < doDnia.rok || (m.y === doDnia.rok && m.m <= doDnia.miesiac)) {
    wynik.push(m)
    m = m.m === 12 ? { m: 1, y: m.y + 1 } : { m: m.m + 1, y: m.y }
  }
  return wynik
}

/**
 * Zwięzły obraz projektu dla modelu. Czysta funkcja: ten sam stan danych daje
 * ten sam obiekt - na tym opiera się ślad, który decyduje o odświeżeniu odprawy.
 */
export function zbudujKontekst(d: DaneProjektu, dzis: Data) {
  const serie = serieZWierszy(d.punkty)
  const policzone = serie.map((s) => {
    const ost = ostatniPunkt(s)
    const poprzednia = s.punkty.at(-2)?.wartosc ?? null
    const roznica = ost && poprzednia !== null ? Math.round((ost.wartosc - poprzednia) * 100) / 100 : null
    const q = ilorazSerii(s)
    return {
      kategoria: s.kategoria,
      nazwa: s.nazwa,
      okres: ost?.okres ?? null,
      wartosc: ost?.wartosc ?? null,
      poprzednia,
      roznica,
      zmianaRr: q ? zmianaRr(q) : null,
      kierunek: kierunek(q),
      malaLiczba: poprzednia !== null && ost !== null && (Math.max(poprzednia, ost.wartosc) < MALA_LICZBA || Math.abs(roznica ?? 0) < MIN_ZMIANA),
      iloraz: q,
    }
  })
  // Kolejność układa kod: model proszony o „największe” potrafił postawić 40% przed 50%.
  const ranking = (znak: 1 | -1) =>
    policzone
      .filter((x) => x.iloraz > 0 && !x.malaLiczba && Math.sign(x.roznica ?? 0) === znak)
      .sort((a, b) => znak * (b.iloraz - a.iloraz))
      .slice(0, 5)
      .map((x) => `${x.kategoria}: ${x.nazwa}, ${x.poprzednia} -> ${x.wartosc} (${x.zmianaRr})`)
  const rankingKpi = { spadki: ranking(-1), wzrosty: ranking(1) }
  const kpi = policzone.map(({ iloraz: _iloraz, ...reszta }) => reszta)

  const rekrutacje = [...d.rekrutacje]
    // `rok` to rok kalendarzowy edycji (W'26 → 2026), więc w jednym roku
    // wiosna jest przed jesienią - tak jak w analizie rekrutacji.
    .sort((a, b) => a.rok - b.rok || (a.sezon === b.sezon ? 0 : a.sezon === 'wiosna' ? -1 : 1))
    // Wiosna jest zawsze kilka razy mniejsza od jesieni (18-31 wobec 100-149 zgłoszeń):
    // bez gotowej zmiany w sezonie model porównywał je ze sobą i widział „zapaść”.
    .map((r, i, wszystkie) => {
      const poprzednia = wszystkie.slice(0, i).reverse().find((x) => x.sezon === r.sezon)
      return {
        edycja: r.edycja,
        sezon: r.sezon === 'jesien' ? 'jesień' : 'wiosna',
        zgloszenia: r.zgloszenia,
        zmianaWSezonie: poprzednia && poprzednia.zgloszenia > 0 ? zmianaRr(r.zgloszenia / poprzednia.zgloszenia) : null,
        przyjeci: r.przyjeci,
        konwersjaProc: r.zgloszenia ? Math.round((r.przyjeci / r.zgloszenia) * 1000) / 10 : null,
      }
    })

  const retencja = d.kohorty.map((k) => ({
    edycja: k.edycja, liczebnosc: k.n_czlonkow, sredniaSemestrow: k.avg_retention_sem, wToku: k.in_progress,
    ...(k.odpadli !== undefined ? { odpadliOdRazu: k.odpadli } : {}),
    ...(k.poRoku ? { poRokuOdPrzyjetych: { ...k.poRoku, aktywniProc: procentAktywnych(k.poRoku) } } : {}),
    aktywniProc: Object.fromEntries([2, 4, 6].filter((s) => k.survival?.[s] !== undefined).map((s) => [`po${s}sem`, Math.round(k.survival![s])])),
  }))

  const alerty = buildAlerts(d.rekrutacje, d.kohorty, serie).map((a) => ({
    waga: a.severity, tytul: a.title, opis: a.detail,
  }))

  const ostatniaEdycja = edycje(d.projekty)[0]
  const projekty = ostatniaEdycja
    ? {
        edycja: ostatniaEdycja,
        lista: kondycjaEdycji(d.projekty, ostatniaEdycja).map((k) => ({
          projekt: k.projekt.projekt,
          obszar: k.projekt.obszar,
          flagi: k.flagi.map((f) => ({ waga: f.waga, tytul: f.tytul, detal: f.detal })),
        })),
      }
    : null

  const rokNaborow = (d.nabory ?? []).map((n) => n.rok).sort(porownajOkresy).at(-1)
  const nabory = liczone((d.nabory ?? []).filter((n) => n.rok === rokNaborow))

  const koniecOkna = przesunDate(dzis, DNI_PLANERA - 1)
  const wOknie = (x: Data) => porownajDaty(x, dzis) >= 0 && porownajDaty(x, koniecOkna) <= 0
  const wydarzenia = d.wydarzenia
    .filter((w) => dniWydarzenia(w).some(wOknie))
    .sort((a, b) => porownajDaty(poczatek(a), poczatek(b)) || porownajWydarzenia(a, b))
    .map((w) => {
      const p = poczatek(w)
      const zaIle = dniMiedzy(dzis, p) - 1
      return {
        data: naTekst(p),
        do: naTekst(koniec(w)),
        kiedy: zaIle < 0 ? 'trwa' : zaIle === 0 ? 'dziś' : zaIle === 1 ? 'jutro' : `za ${zaIle} dni`,
        dzienTygodnia: dzienTygodnia(p.rok, p.miesiac, p.dzien),
        tytul: w.tytul,
        kategoria: KATEGORIE[w.kategoria].etykieta,
        czas: opisCzasu(w),
        miejsce: opisMiejsca(w),
        osoby: opisOsob(w.osoby),
      }
    })

  const kolizje = miesiaceOkna(dzis, koniecOkna).flatMap((m) =>
    [...kolizjeWMiesiacu(d.wydarzenia, m)]
      .map(([dzien, k]) => ({ data: { rok: m.y, miesiac: m.m, dzien }, k }))
      .filter((x) => wOknie(x.data))
      .map((x) => ({
        data: naTekst(x.data),
        osoby: x.k.osoby.map((o) => `${o.osoba}${o.twarda ? ' (nakładają się)' : ''}`),
        sale: x.k.sale.map((s) => s.sala),
      })),
  )

  const poKohortach = new Map<string, Record<string, number>>()
  for (const c of d.czlonkowie) {
    const statusy = poKohortach.get(c.kohorta_edycja) ?? {}
    statusy[c.status] = (statusy[c.status] ?? 0) + 1
    poKohortach.set(c.kohorta_edycja, statusy)
  }
  const czlonkowie = [...poKohortach].map(([kohorta, statusy]) => ({ kohorta, statusy }))

  const kom = obrazKomisji(d.punkty)
  const lata = ostatnieLata(kom)
  const komisje = lata && {
    okres: lata.teraz,
    poprzedni: lata.przed,
    lista: kom.map((k) => {
      const z = sredniaZebran(k, lata.przed, lata.teraz)
      return {
        komisja: k.nazwa,
        srednioNaZebraniu: { przed: z.przed, teraz: z.teraz },
        czlonkowiePoZimie: jednaWartosc(k, CZLONKOWIE_ZIMA, lata.przed, lata.teraz),
        przyjeci: sumaWierszy(k, [PRZYJECI], lata.przed, lata.teraz),
        zgloszeniaDoProjektow: sumaWierszy(k, [ZARZAD, TEAM], lata.przed, lata.teraz),
      }
    }),
  }

  return {
    meta: { data: naTekst(dzis), dzienTygodnia: dzienTygodnia(dzis.rok, dzis.miesiac, dzis.dzien) },
    kpi,
    rankingKpi,
    ...(komisje ? { komisje } : {}),
    rekrutacje,
    retencja,
    alerty,
    projekty,
    ...(nabory.length ? {
      nabory: {
        rok: rokNaborow,
        projektyBezKoordynatoraPoPierwszymNaborze: bezKoordynatoraZaPierwszym(nabory),
        lista: nabory.map((n) => ({ nabor: nazwaNaboru(n), przedluzenia: przedluzenia(n), termin: terminy(n).at(-1), status: STATUSY[n.status] })),
      },
    } : {}),
    planer: {
      semestr: d.semestr.nazwa,
      sesjaOperacyjna: d.sesja.wlaczony ? 'trwa' : 'nie trwa',
      propozycjeDoDecyzji: d.propozycje,
      sklad: d.sklad,
      wydarzenia,
      kolizje,
    },
    czlonkowie,
    strony: d.strony.map((s) => ({
      strona: s.nazwa,
      okres: `${s.okres.od} - ${s.okres.do}`,
      klikniecia: s.biezace.klikniecia,
      wyswietlenia: s.biezace.wyswietlenia,
      sredniaPozycja: Math.round(s.biezace.pozycja * 10) / 10,
      zmianaKlikniecProc: s.zmiana.klikniecia === null ? null : Math.round(s.zmiana.klikniecia * 100),
      alertSpadku: s.alert,
      // Sezonowa strona poza sezonem ma naturalnie mały ruch - nie wnioskuj ze spadku.
      sezonowa: s.sezonowa === true,
      topZapytania: s.zapytania.slice(0, 3).map((z) => z.tekst),
    })),
    skrzynka: d.skrzynka,
    dziennik: d.dziennik,
    orbita: d.orbita,
    notatki: d.notatki,
    // Tylko gdy coś zawiodło: stały pusty klucz zmieniłby ślad i wymusił nową odprawę.
    ...(d.braki.length ? { nieodczytane: d.braki } : {}),
  }
}

export type KontekstProjektu = ReturnType<typeof zbudujKontekst>
