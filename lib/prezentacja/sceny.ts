import type { DaneArkusza, StanPlanera } from '@/lib/asystent/dane'
import { najblizszeWydarzenia } from '@/lib/asystent/fakty'
import { ilorazSerii, ostatniPunkt, serieZWierszy } from '@/lib/kpi/serie'
import type { Data } from '@/lib/planer/trwanie'
import { procentAktywnych, retencjaPoRoku } from '@/lib/retencja/utrzymanie'
import { mean } from '@/lib/stats'
import type { Kohorta, Rekrutacja } from '@/types'

export interface Slupek {
  nazwa: string
  wartosc: number
  /** Wyróżniony - ostatnia edycja. */
  teraz?: boolean
}

/** Jedna plansza prezentacji. Wykres i lista wchodzą po liczbie. */
export interface Scena {
  id: string
  nad: string
  tytul: string
  liczba?: { wartosc: number; miejsca: number; jednostka: string }
  opis?: string
  slupki?: { podpis: string; jednostka: string; dane: Slupek[] }
  lista?: { tytul: string; szczegol: string }[]
}

const MAKS_SLUPKOW = 8
const MAKS_LISTY = 5

/** Ta sama kolejność edycji co w przeglądzie Analityki. */
const poEdycji = (a: Rekrutacja | Kohorta, b: Rekrutacja | Kohorta) => a.rok - b.rok || (a.sezon === b.sezon ? 0 : a.sezon === 'wiosna' ? -1 : 1)
const zOstatnim = (d: Slupek[]) => d.slice(-MAKS_SLUPKOW).map((s, i, t) => (i === t.length - 1 ? { ...s, teraz: true } : s))
const zaokr = (n: number, m = 0) => Math.round(n * 10 ** m) / 10 ** m

/** Plansze z tego, co jest w danych - bez pustych. */
export function sceny(a: DaneArkusza, planer: Pick<StanPlanera, 'wydarzenia'>, dzis: Data): Scena[] {
  const wynik: Scena[] = [{ id: 'start', nad: 'Samorząd Studentów UEW', tytul: 'Stan organizacji', opis: `${String(dzis.dzien).padStart(2, '0')}.${String(dzis.miesiac).padStart(2, '0')}.${dzis.rok}` }]

  const rekr = a.rekrutacje.filter((r) => r.zgloszenia > 0).sort(poEdycji)
  const ost = rekr.at(-1)
  if (ost) {
    wynik.push({
      id: 'zgloszenia', nad: `Rekrutacja ${ost.edycja}`, tytul: 'Tyle osób chciało do nas dołączyć',
      liczba: { wartosc: ost.zgloszenia, miejsca: 0, jednostka: 'zgłoszeń' },
      slupki: { podpis: 'Zgłoszenia w kolejnych edycjach', jednostka: '', dane: zOstatnim(rekr.map((r) => ({ nazwa: r.edycja, wartosc: r.zgloszenia }))) },
    })
    wynik.push({
      id: 'konwersja', nad: `Rekrutacja ${ost.edycja}`, tytul: 'Tylu z nich przyjęliśmy',
      liczba: { wartosc: zaokr((ost.przyjeci / ost.zgloszenia) * 100, 1), miejsca: 1, jednostka: '%' },
      opis: `${ost.przyjeci} z ${ost.zgloszenia} osób`,
      slupki: { podpis: 'Przyjęci w procentach zgłoszeń', jednostka: '%', dane: zOstatnim(rekr.map((r) => ({ nazwa: r.edycja, wartosc: zaokr((r.przyjeci / r.zgloszenia) * 100) }))) },
    })
  }

  const zamkniete = a.kohorty.filter((k) => !k.in_progress).sort(poEdycji)
  if (zamkniete.length) {
    const srednia = mean(zamkniete.map((k) => k.avg_retention_sem))
    const poRoku = retencjaPoRoku(a.kohorty)
    wynik.push({
      id: 'retencja', nad: 'Retencja', tytul: 'Tak długo z nami zostają',
      liczba: { wartosc: zaokr(srednia, 1), miejsca: 1, jednostka: 'semestru' },
      opis: poRoku ? `Po roku działa ${procentAktywnych(poRoku.ostatni)}% przyjętych w naborze ${poRoku.edycja}` : undefined,
      slupki: { podpis: 'Średnia liczba semestrów po edycjach', jednostka: '', dane: zOstatnim(zamkniete.map((k) => ({ nazwa: k.edycja, wartosc: zaokr(k.avg_retention_sem, 1) }))) },
    })
  }

  const zmiany = serieZWierszy(a.punkty).flatMap((s) => {
    const i = ilorazSerii(s)
    return i > 0 ? [{ s, i }] : []
  })
  if (zmiany.length) {
    const rosnace = zmiany.filter((z) => z.i > 1).sort((x, y) => y.i - x.i)
    wynik.push({
      id: 'kpi', nad: 'KPI rok do roku', tytul: 'Tyle wskaźników rośnie',
      liczba: { wartosc: rosnace.length, miejsca: 0, jednostka: `z ${zmiany.length}` },
      lista: rosnace.slice(0, MAKS_LISTY).map(({ s, i }) => ({ tytul: `${s.kategoria}: ${s.nazwa}`, szczegol: `+${Math.round((i - 1) * 100)}%, teraz ${ostatniPunkt(s)!.wartosc.toLocaleString('pl-PL')}` })),
    })
  }

  const przed = najblizszeWydarzenia(planer.wydarzenia, dzis, MAKS_LISTY)
  if (przed.length) wynik.push({ id: 'kalendarz', nad: 'Sesja Operacyjna', tytul: 'Co przed nami', lista: przed.map((w) => ({ tytul: w.tytul, szczegol: w.kiedy })) })
  return wynik
}
