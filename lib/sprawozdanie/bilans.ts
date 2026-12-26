import type { DaneArkusza } from '@/lib/asystent/dane'
import { polnocWarszawa } from '@/lib/czas'
import type { Ksiega } from '@/lib/dziennik/typy'
import { porownajOkresy, serieZWierszy } from '@/lib/kpi/serie'
import type { Zadanie } from '@/lib/orbita/typy'
import { koniec, poczatek, porownajDaty, przesunDate, type Data } from '@/lib/planer/trwanie'
import { KATEGORIE, KLUCZE_KATEGORII, type Kategoria, type Wydarzenie } from '@/lib/planer/typy'
import { KATEGORIE_SPRAW, type Sprawa } from '@/lib/skrzynka/typy'
import type { Projekt, Rekrutacja } from '@/types'
import type { Zakres } from './zakres'

export interface ZrodlaBilansu {
  arkusz: DaneArkusza
  wydarzenia: Wydarzenie[] | null
  zadania: Zadanie[] | null
  sprawy: Pick<Sprawa, 'status' | 'kategoria' | 'organizacja' | 'ostatnia'>[] | null
  strony: { nazwa: string; klikniecia: number; wyswietlenia: number }[] | null
  /** Strony, których Google nie oddał. */
  stronyBezDanych: string[]
  ksiega: Ksiega | null
}

/** Liczby okresu - wspólne dla sprawozdania i filmu, żeby nigdy się nie rozjechały. */
export interface Bilans {
  wydarzenia: {
    razem: number
    kategorie: { kategoria: Kategoria; nazwa: string; ile: number }[]
    miesiace: { nazwa: string; ile: number }[]
    najwazniejsze: { tytul: string; kiedy: string }[]
  } | null
  zadania: { zamkniete: string[]; etapy: number; otwarte: number } | null
  skrzynka: { sprawy: number; zalatwione: number; organizacje: number } | null
  strony: { klikniecia: number; wyswietlenia: number; najlepsza: { nazwa: string; klikniecia: number } | null } | null
  rekrutacje: Rekrutacja[]
  kpi: { nazwa: string; teraz: number; przedtem: number | null }[]
  projekty: { lista: Projekt[]; plan: number; wydane: number; uczestnicy: number } | null
  dziennik: { innowacje: string[]; cele: string[] } | null
  zawiodly: string[]
}

const NAZWY_MIESIECY = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień']
/** Kategorie, które pokazuje się na zewnątrz - zebrania i komisje zostają w liczbach. */
const NA_LISTE: Kategoria[] = ['SSUEW', 'PROJEKTY']
const dwie = (n: number) => String(n).padStart(2, '0')
const suma = <T,>(l: T[], f: (x: T) => number) => l.reduce((s, x) => s + f(x), 0)

export function zbierzBilans(zakres: Zakres, z: ZrodlaBilansu, dzis: Data): Bilans {
  // W trwającym okresie liczy się to, co już było, a nie plany.
  const koniecOkna = porownajDaty(dzis, zakres.do) < 0 ? dzis : zakres.do
  const odMs = polnocWarszawa(zakres.od)
  const doMs = polnocWarszawa(przesunDate(koniecOkna, 1))
  const wOknie = (ms: number | null) => ms !== null && ms >= odMs && ms < doMs

  const w = z.wydarzenia?.filter((x) => porownajDaty(koniec(x), zakres.od) >= 0 && porownajDaty(poczatek(x), koniecOkna) <= 0 && !x.dzienWolny)
    .sort((a, b) => porownajDaty(poczatek(a), poczatek(b)))

  const zadania = z.zadania && {
    zamkniete: z.zadania.filter((x) => wOknie(x.zamkniete)).sort((a, b) => a.zamkniete! - b.zamkniete!).map((x) => x.tytul),
    etapy: suma(z.zadania, (x) => x.etapy.filter((e) => wOknie(e.zamkniety)).length),
    otwarte: z.zadania.filter((x) => x.zamkniete === null).length,
  }

  const sprawy = z.sprawy?.filter((s) => KATEGORIE_SPRAW.includes(s.kategoria) && s.status !== 'pominieta' && wOknie(s.ostatnia.kiedy))
  const najlepsza = z.strony?.reduce<{ nazwa: string; klikniecia: number } | null>((a, s) => (s.klikniecia > (a?.klikniecia ?? 0) ? { nazwa: s.nazwa, klikniecia: s.klikniecia } : a), null)

  const sezony = zakres.semestry.map((s) => (s.id.endsWith('Z') ? { sezon: 'jesien', rok: Number(s.id.slice(0, 4)) } : { sezon: 'wiosna', rok: Number(s.id.slice(0, 4)) + 1 }))
  const projekty = z.arkusz.projekty.filter((p) => p.edycja === zakres.okres)

  return {
    wydarzenia: w ? {
      razem: w.length,
      kategorie: KLUCZE_KATEGORII.map((k) => ({ kategoria: k, nazwa: KATEGORIE[k].etykieta, ile: w.filter((x) => x.kategoria === k).length })).filter((k) => k.ile),
      miesiace: zakres.semestry.flatMap((s) => s.miesiace).filter((m) => m.y < koniecOkna.rok || (m.y === koniecOkna.rok && m.m <= koniecOkna.miesiac))
        .map((m) => ({ nazwa: NAZWY_MIESIECY[m.m - 1], ile: w.filter((x) => x.miesiac === m.m && x.rok === m.y).length })),
      najwazniejsze: w.filter((x) => NA_LISTE.includes(x.kategoria)).map((x) => ({ tytul: x.tytul, kiedy: `${dwie(x.dzien)}.${dwie(x.miesiac)}.${x.rok}` })),
    } : null,
    zadania,
    skrzynka: sprawy ? { sprawy: sprawy.length, zalatwione: sprawy.filter((s) => s.status === 'zalatwiona').length, organizacje: new Set(sprawy.map((s) => s.organizacja).filter(Boolean)).size } : null,
    strony: z.strony?.length ? { klikniecia: suma(z.strony, (s) => s.klikniecia), wyswietlenia: suma(z.strony, (s) => s.wyswietlenia), najlepsza: najlepsza ?? null } : null,
    rekrutacje: z.arkusz.rekrutacje.filter((r) => sezony.some((s) => s.sezon === r.sezon && s.rok === r.rok)).sort((a, b) => a.rok - b.rok),
    kpi: serieZWierszy(z.arkusz.punkty).flatMap((s) => {
      const p = s.punkty.find((x) => x.okres === zakres.okres)
      const przed = s.punkty.filter((x) => porownajOkresy(x.okres, zakres.okres) < 0).at(-1)
      return p ? [{ nazwa: `${s.kategoria}: ${s.nazwa}`, teraz: p.wartosc, przedtem: przed?.wartosc ?? null }] : []
    }),
    projekty: projekty.length ? { lista: projekty, plan: suma(projekty, (p) => p.budzet_plan), wydane: suma(projekty, (p) => p.budzet_wydany), uczestnicy: suma(projekty, (p) => p.uczestnicy) } : null,
    dziennik: z.ksiega && {
      innowacje: z.ksiega.wpisy.filter((x) => x.dzial === 'innowacja' && wOknie(x.utworzono)).map((x) => x.tytul),
      cele: z.ksiega.wpisy.flatMap((x) => (x.dzial === 'strategia' ? x.cele.filter((c) => ostatniStanCelu(x.adnotacje, c.id, wOknie)).map((c) => c.tresc) : [])),
    },
    zawiodly: [
      ...z.arkusz.zawiodly,
      ...(z.wydarzenia ? [] : ['Sesja Operacyjna']), ...(z.zadania ? [] : ['Orbita']), ...(z.sprawy ? [] : ['Skrzynka']),
      ...(z.strony ? z.stronyBezDanych.map((n) => `Strony (${n})`) : ['Strony']), ...(z.ksiega ? [] : ['Dziennik']),
    ],
  }
}

/** Cel liczy się, gdy ostatnia adnotacja o nim mówi „zrealizowany” i zapadła w tym okresie. */
function ostatniStanCelu(adnotacje: { celId: string | null; stanCelu: string | null; kiedy: number }[], celId: string, wOknie: (ms: number) => boolean): boolean {
  const o = adnotacje.filter((a) => a.celId === celId && a.stanCelu).sort((a, b) => a.kiedy - b.kiedy).at(-1)
  return o?.stanCelu === 'zrealizowany' && wOknie(o.kiedy)
}
