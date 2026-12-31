import { porownajOkresy, serieZWierszy } from '@/lib/kpi/serie'
import type { Data } from '@/lib/planer/trwanie'
import type { Sezon } from '@/types'
import { MIESIACE, naOkres, okresMiesiaca, przesunOkres } from './komorki'
import type { StanArkusza } from './plan'
import type { WierszImportu } from './typy'

/** Jedno miejsce do uzupełnienia: pola do wpisania i wiersz, który z nich powstanie. */
export interface Brak {
  id: string
  tytul: string
  /** Poprzednia wartość - podpowiada rząd wielkości. */
  podpowiedz?: string
  pola: { pole: string; etykieta: string }[]
  wiersz: WierszImportu
}

export interface GrupaBrakow {
  id: string
  tytul: string
  opis: string
  braki: Brak[]
}

/** Rok akademicki, w którym jesteśmy. */
export const biezacyOkres = (d: Data) => okresMiesiaca(d.miesiac, d.rok)

/**
 * Rok, który zapewne ktoś właśnie wpisuje: następny po ostatnim wpisanym, ale
 * nigdy przyszły. Po pierwszej liczbie bieżącego roku podpowiedź uciekałaby o rok dalej.
 */
export function rokDoWpisania(ostatni: string | undefined, dzis: Data): string {
  const teraz = biezacyOkres(dzis)
  const nast = ostatni && naOkres(ostatni) ? przesunOkres(ostatni, 1) : teraz
  return porownajOkresy(nast, teraz) < 0 ? nast : teraz
}

const edycja = (sezon: Sezon, rok: number) => `${sezon === 'jesien' ? 'J' : 'W'}'${String(rok).slice(2)}`
const kolejna = (e: { sezon: Sezon; rok: number }): { sezon: Sezon; rok: number } => (e.sezon === 'wiosna' ? { sezon: 'jesien', rok: e.rok } : { sezon: 'wiosna', rok: e.rok + 1 })
const nr = (e: { sezon: Sezon; rok: number }) => e.rok * 2 + (e.sezon === 'jesien' ? 1 : 0)

/** Edycja, której ludzie właśnie wchodzą do Samorządu: jesienna od października, wiosenna od marca. */
export function biezacaEdycja({ rok, miesiac }: Data): { edycja: string; sezon: Sezon; rok: number } {
  const e: { sezon: Sezon; rok: number } = miesiac >= 10 ? { sezon: 'jesien', rok } : miesiac >= 3 ? { sezon: 'wiosna', rok } : { sezon: 'jesien', rok: rok - 1 }
  return { edycja: edycja(e.sezon, e.rok), ...e }
}

/** Ostatnia rekrutacja, której wyniki powinny już być: jesienna od listopada, wiosenna od maja. */
function ostatniaRekrutacja({ rok, miesiac }: Data): { sezon: Sezon; rok: number } {
  if (miesiac >= 11) return { sezon: 'jesien', rok }
  if (miesiac <= 4) return { sezon: 'jesien', rok: rok - 1 }
  return { sezon: 'wiosna', rok }
}

function rekrutacje(s: StanArkusza, dzis: Data): Brak[] {
  const koniec = ostatniaRekrutacja(dzis)
  const pierwsza = [...s.rekrutacje].sort((a, b) => nr(a) - nr(b))[0] ?? koniec
  const wynik: Brak[] = []
  for (let e = { sezon: pierwsza.sezon, rok: pierwsza.rok }; nr(e) <= nr(koniec) && wynik.length < 20; e = kolejna(e)) {
    if (s.rekrutacje.some((r) => r.sezon === e.sezon && r.rok === e.rok)) continue
    const nazwa = edycja(e.sezon, e.rok)
    wynik.push({
      id: `rekrutacje:${nazwa}`, tytul: `Rekrutacja ${nazwa}`,
      pola: [{ pole: 'zgloszenia', etykieta: 'zgłoszenia' }, { pole: 'przyjeci', etykieta: 'przyjęci' }],
      wiersz: { zbior: 'rekrutacje', pola: { edycja: nazwa, ...e } },
    })
  }
  return wynik
}

function kohorty(s: StanArkusza, dzis: Data): Brak[] {
  const jest = new Set(s.kohorty.map(nr))
  // Edycje z listą osób liczą się same, a w semestrze rekrutacji nie ma jeszcze czego liczyć.
  const zListy = new Set(s.czlonkowie.map((c) => c.kohorta_edycja))
  const probna = nr(biezacaEdycja(dzis))
  return s.rekrutacje.filter((r) => !jest.has(nr(r)) && !zListy.has(r.edycja) && nr(r) < probna).sort((a, b) => nr(a) - nr(b)).map((r) => {
    const nazwa = edycja(r.sezon, r.rok)
    return {
      id: `kohorty:${nazwa}`, tytul: `Retencja ${nazwa}`, podpowiedz: `przyjętych było ${r.przyjeci}`,
      pola: [{ pole: 'n_czlonkow', etykieta: 'osób' }, { pole: 'avg_retention_sem', etykieta: 'średnio sem.' }, { pole: 'max_retention_sem', etykieta: 'najdłużej sem.' }],
      // Świeżo wpisana edycja zwykle wciąż działa - „w toku” nie zaniża średnich.
      wiersz: { zbior: 'kohorty', pola: { edycja: nazwa, sezon: r.sezon, rok: r.rok, in_progress: true } },
    }
  })
}

/** Rok kalendarzowy, w którym miesiąc wypada w danym roku akademickim. */
const minal = (miesiac: number, okres: string, dzis: Data) => {
  const rok = Number(okres.slice(0, 4)) + (miesiac >= 10 ? 0 : 1)
  return rok < dzis.rok || (rok === dzis.rok && miesiac < dzis.miesiac)
}

/** Dziury w istniejących seriach KPI. Bieżący rok osobno: część liczb jeszcze się nie wydarzyła. */
function kpi(s: StanArkusza, dzis: Data): { zalegle: Brak[]; biezace: Brak[] } {
  const teraz = biezacyOkres(dzis)
  const zalegle: Brak[] = []
  const biezace: Brak[] = []
  for (const seria of serieZWierszy(s.kpi)) {
    const okresy = seria.punkty.map((p) => p.okres).filter((o) => /^\d{4}\/\d{4}$/.test(o)).sort(porownajOkresy)
    if (!okresy.length) continue
    const m = MIESIACE.indexOf(seria.nazwa) + 1
    for (let o = okresy[0]; porownajOkresy(o, teraz) <= 0; o = przesunOkres(o, 1)) {
      if (okresy.includes(o)) continue
      if (m && !minal(m, o, dzis)) continue
      const przed = [...seria.punkty].reverse().find((p) => porownajOkresy(p.okres, o) < 0)
      const brak: Brak = {
        id: `kpi:${seria.kategoria}:${seria.nazwa}:${o}`, tytul: `${seria.kategoria}: ${seria.nazwa} ${o}`,
        podpowiedz: przed && `poprzednio ${String(przed.wartosc).replace('.', ',')}`,
        pola: [{ pole: 'wartosc', etykieta: 'wartość' }],
        wiersz: { zbior: 'kpi', pola: { kategoria: seria.kategoria, nazwa: seria.nazwa, okres: o } },
      }
      // Miesiąc, który minął, jest zaległy także w bieżącym roku.
      ;(o === teraz && !m ? biezace : zalegle).push(brak)
    }
  }
  return { zalegle, biezace }
}

function projekty(s: StanArkusza): Brak[] {
  const pola = [{ pole: 'budzet_plan', etykieta: 'budżet przyznany' }, { pole: 'budzet_wydany', etykieta: 'budżet wydany' }, { pole: 'uczestnicy', etykieta: 'uczestnicy' }] as const
  return s.projekty.flatMap((p) => {
    const puste = pola.filter((x) => !p[x.pole])
    return puste.length ? [{ id: `projekty:${p.projekt}:${p.edycja}`, tytul: `${p.projekt} ${p.edycja}`, pola: [...puste], wiersz: { zbior: 'projekty' as const, pola: { projekt: p.projekt, edycja: p.edycja } } }] : []
  })
}

/** Wszystko, co można dopisać od ręki - od najważniejszych. Puste grupy odpadają. */
export function zbierzBraki(s: StanArkusza, dzis: Data): GrupaBrakow[] {
  const k = kpi(s, dzis)
  return [
    { id: 'rekrutacje', tytul: 'Rekrutacje', opis: 'zgłoszenia i przyjęci', braki: rekrutacje(s, dzis) },
    { id: 'kpi', tytul: 'Zaległe KPI', opis: 'liczby z minionych miesięcy i lat', braki: k.zalegle },
    { id: 'kpi-teraz', tytul: `KPI ${biezacyOkres(dzis)}`, opis: 'wpisuj, gdy się wydarzą', braki: k.biezace },
    { id: 'projekty', tytul: 'Projekty', opis: 'zera, które mogą być pustymi polami', braki: projekty(s) },
    { id: 'kohorty', tytul: 'Retencja', opis: 'edycje bez policzonej długości działania', braki: kohorty(s, dzis) },
  ].filter((g) => g.braki.length)
}
