import type { Rola } from '@/lib/auth/role'
import { naIso, porownajDaty, przesunDate, zIso, type Data } from '@/lib/planer/trwanie'

export interface WpisPalety {
  tytul: string
  /** Skąd to jest: „Orbita”, „Sesja Operacyjna · 12.03.2027”. */
  opis: string
  link: string
}

const EKRANY: (WpisPalety & { tylkoWlasciciel?: true; slowa?: string })[] = [
  { tytul: 'Kokpit', opis: 'ekran', link: '/', slowa: 'deck na dzis start' },
  { tytul: 'Sesja Operacyjna', opis: 'ekran', link: '/planer', slowa: 'planer kalendarz semestr wydarzenia' },
  { tytul: 'Analityka', opis: 'ekran', link: '/analytics', slowa: 'przeglad' },
  { tytul: 'Rekrutacje', opis: 'Analityka', link: '/analytics/rekrutacje' },
  { tytul: 'Retencja', opis: 'Analityka', link: '/analytics/retencja' },
  { tytul: 'Członkowie', opis: 'Analityka', link: '/analytics/czlonkowie' },
  { tytul: 'KPI', opis: 'Analityka', link: '/analytics/kpi' },
  { tytul: 'Komisje', opis: 'Analityka', link: '/analytics/komisje', slowa: 'hr promocja finanse administracja dijk kz zebrania frekwencja obecnosc' },
  { tytul: 'Projekty', opis: 'Analityka', link: '/analytics/projekty' },
  { tytul: 'Nabory', opis: 'Analityka', link: '/analytics/nabory', slowa: 'przedluzenia koordynator czlonek zarzadu zespol funkcje' },
  { tytul: 'Lejek', opis: 'Analityka', link: '/analytics/lejek' },
  { tytul: 'Korelacje', opis: 'Analityka', link: '/analytics/korelacje' },
  { tytul: 'Prognozy', opis: 'Analityka', link: '/analytics/prognozy' },
  { tytul: 'Alerty', opis: 'Analityka', link: '/analytics/alerty' },
  { tytul: 'Wpisz dane do Analityki', opis: 'Analityka', link: '/analytics/wpis', slowa: 'uzupelnij dodaj braki wklej excel import' },
  { tytul: 'Prezentacja', opis: 'pełny ekran', link: '/prezentacja', slowa: 'rzutnik slajdy' },
  { tytul: 'Orbita', opis: 'ekran', link: '/orbita', slowa: 'zadania', tylkoWlasciciel: true },
  { tytul: 'Dziennik Stratega', opis: 'ekran', link: '/dziennik', slowa: 'ksiega', tylkoWlasciciel: true },
  { tytul: 'Skrzynka', opis: 'ekran', link: '/skrzynka', slowa: 'mail poczta kontakt', tylkoWlasciciel: true },
  { tytul: 'Skrzynka w liczbach', opis: 'ekran', link: '/skrzynka/statystyki', slowa: 'statystyki mail kontakt sla czas odpowiedzi' },
  { tytul: 'Jak pracujemy z kontakt@', opis: 'instrukcja', link: '/skrzynka/instrukcja', slowa: 'skrzynka mail pomoc zarzad' },
  { tytul: 'Strony', opis: 'ekran', link: '/strony', slowa: 'search console google', tylkoWlasciciel: true },
  { tytul: 'Zespół IT', opis: 'ekran', link: '/it', slowa: 'github pr pull request galezie repozytoria dokumentacja', tylkoWlasciciel: true },
  { tytul: 'Tablica zadań IT', opis: 'Zespół IT', link: '/it#it-tablica', slowa: 'taski kanban przypiete zadanie', tylkoWlasciciel: true },
  { tytul: 'Centrum dowodzenia', opis: 'ekran na telewizor', link: '/centrum', slowa: 'mapa na zywo biuro tv pelny ekran', tylkoWlasciciel: true },
  { tytul: 'Status stron', opis: 'strona publiczna', link: '/status', slowa: 'awaria dziala uptime', tylkoWlasciciel: true },
  { tytul: 'Rejestr dostępów', opis: 'Zespół IT', link: '/it/dostepy', slowa: 'konta domeny kto ma dostep wygasa', tylkoWlasciciel: true },
  { tytul: 'Poniedziałkowa odprawa IT', opis: 'Zespół IT', link: '/it/odprawa', slowa: 'mail tydzien zespol', tylkoWlasciciel: true },
  { tytul: 'Dziennik wdrożeń', opis: 'Zespół IT', link: '/it/wdrozenia', slowa: 'zmiany nowosci changelog', tylkoWlasciciel: true },
  { tytul: 'Jak pracuje Zespół IT', opis: 'zasady', link: '/it/zasady', slowa: 'github instrukcja pomoc', tylkoWlasciciel: true },
  { tytul: 'Mapa Samorządu', opis: 'ekran', link: '/mapa', slowa: 'konstelacja', tylkoWlasciciel: true },
  { tytul: 'Raport tygodnia', opis: 'ekran', link: '/raport', slowa: 'podsumowanie', tylkoWlasciciel: true },
  { tytul: 'Sprawozdanie', opis: 'semestr albo rok', link: '/sprawozdanie', slowa: 'podsumowanie kadencja szkic', tylkoWlasciciel: true },
  { tytul: 'Film z kadencji', opis: 'pełny ekran', link: '/film', slowa: 'wrapped wideo podsumowanie', tylkoWlasciciel: true },
  { tytul: 'Powiadomienia', opis: 'ustawienia', link: '/powiadomienia', slowa: 'mail telefon', tylkoWlasciciel: true },
]

export const ekrany = (rola: Rola) => EKRANY.filter((e) => rola === 'owner' || !e.tylkoWlasciciel)

/** Bez wielkości liter i polskich znaków: „budzet” znajduje „Budżet”. */
export const uprosc = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const MAKS = 12

/** Wszystkie słowa muszą wystąpić; wyżej to, co zaczyna się od wpisanego tekstu. */
export function szukaj<T extends WpisPalety & { slowa?: string }>(pytanie: string, wpisy: T[]): T[] {
  const q = uprosc(pytanie.trim())
  if (!q) return wpisy.slice(0, MAKS)
  const slowa = q.split(/\s+/)
  return wpisy
    .flatMap((w) => {
      const tytul = uprosc(w.tytul)
      const calosc = `${tytul} ${uprosc(w.opis)} ${w.slowa ?? ''}`
      if (!slowa.every((s) => calosc.includes(s))) return []
      const punkty = tytul.startsWith(q) ? 0 : tytul.includes(` ${q}`) ? 1 : slowa.every((s) => tytul.includes(s)) ? 2 : 3
      return [{ w, punkty }]
    })
    .sort((a, b) => a.punkty - b.punkty)
    .slice(0, MAKS)
    .map((x) => x.w)
}

const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'wrzesnia', 'pazdziernika', 'listopada', 'grudnia']

export interface PolecenieDodania {
  tytul: string
  data: Data
}

/** Data bez roku to najbliższa taka data - w grudniu „12 marca” znaczy marzec przyszłego roku. */
function zTekstu(dzien: number, miesiac: number, rok: number | null, dzis: Data): Data | null {
  for (const r of rok ? [rok] : [dzis.rok, dzis.rok + 1]) {
    const d = { rok: r, miesiac, dzien }
    // Odrzuca 31 lutego: po przejściu przez kalendarz data musi zostać ta sama.
    const taSama = naIso(przesunDate(d, 0)) === naIso(d) && zIso(naIso(d)) !== null
    if (taSama && (rok || porownajDaty(d, dzis) >= 0)) return d
  }
  return null
}

/** „dodaj zebranie zarządu 12 marca”, „dodaj Gala 12.03”, „dodaj spotkanie jutro”. */
export function polecenieDodania(pytanie: string, dzis: Data): PolecenieDodania | null {
  const m = /^\s*(?:dodaj|nowe|nowy)\s+(.+)$/i.exec(pytanie)
  if (!m) return null
  const reszta = m[1].trim()
  const slowa = reszta.split(/\s+/)
  const proste = slowa.map(uprosc)
  let data: Data | null = null
  let od = -1
  let ile = 0
  for (let i = 0; i < slowa.length && !data; i++) {
    const liczbowa = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/.exec(proste[i])
    const mies = MIESIACE.indexOf(proste[i + 1] ?? '')
    if (proste[i] === 'dzis' || proste[i] === 'dzisiaj' || proste[i] === 'jutro' || proste[i] === 'pojutrze') {
      data = przesunDate(dzis, proste[i] === 'jutro' ? 1 : proste[i] === 'pojutrze' ? 2 : 0)
      ile = 1
    } else if (liczbowa) {
      data = zTekstu(Number(liczbowa[1]), Number(liczbowa[2]), liczbowa[3] ? Number(liczbowa[3]) : null, dzis)
      ile = 1
    } else if (/^\d{1,2}$/.test(proste[i]) && mies >= 0) {
      const rok = /^\d{4}$/.test(proste[i + 2] ?? '') ? Number(proste[i + 2]) : null
      data = zTekstu(Number(proste[i]), mies + 1, rok, dzis)
      ile = rok ? 3 : 2
    }
    od = i
  }
  if (!data) return null
  const tytul = [...slowa.slice(0, od), ...slowa.slice(od + ile)].join(' ')
    .replace(/^wydarzenie(\s+|$)/i, '')
    .replace(/\s+(w dniu|na)$/i, '')
    .trim()
  return { tytul, data }
}
