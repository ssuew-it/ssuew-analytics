import type { Bilans } from './bilans'
import type { Zakres } from './zakres'

export interface Sekcja {
  id: string
  tytul: string
  tekst: string
}

const l = (n: number, miejsca = 0) => n.toLocaleString('pl-PL', { maximumFractionDigits: miejsca, useGrouping: 'always' } as Intl.NumberFormatOptions)
const zl = (n: number) => `${l(n)} zł`
const punkty = (t: string[]) => t.map((x) => `- ${x}`).join('\n')

/** „1 zadanie, 2 zadania, 5 zadań”. */
export function odmiana(n: number, jeden: string, kilka: string, wiele: string): string {
  const d = n % 10
  const s = n % 100
  return `${l(n)} ${n === 1 ? jeden : d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele}`
}

const MAKS_KPI = 12

/**
 * Szkic do poprawienia ręką Stratega: same fakty z modułów, bez ocen.
 * Sekcja bez danych nie powstaje - pusty akapit wyglądałby na zaniedbanie.
 */
export function szkic(zakres: Zakres, b: Bilans): Sekcja[] {
  const s: Sekcja[] = []
  const dodaj = (id: string, tytul: string, ...akapity: (string | 0 | false | null | undefined)[]) => {
    const tekst = akapity.filter(Boolean).join('\n\n')
    if (tekst) s.push({ id, tytul, tekst })
  }

  const w = b.wydarzenia
  const skroty = [
    w?.razem && `W kalendarzu Samorządu: ${odmiana(w.razem, 'wydarzenie', 'wydarzenia', 'wydarzeń')}.`,
    b.zadania?.zamkniete.length && `Doprowadzone do końca: ${odmiana(b.zadania.zamkniete.length, 'zadanie', 'zadania', 'zadań')}.`,
    b.rekrutacje.length && `Nowi działacze: ${b.rekrutacje.reduce((x, r) => x + r.przyjeci, 0)}.`,
    b.skrzynka?.sprawy && `Korespondencja: ${odmiana(b.skrzynka.sprawy, 'sprawa', 'sprawy', 'spraw')}.`,
    b.strony && `Wejścia na strony z Google: ${l(b.strony.klikniecia)}.`,
  ].filter((x): x is string => !!x)
  dodaj('skrot', 'W skrócie', skroty.length > 0 && punkty(skroty))

  if (w?.razem) {
    const szczyt = [...w.miesiace].sort((x, y) => y.ile - x.ile)[0]
    dodaj('wydarzenia', 'Wydarzenia i spotkania',
      `Odbyło się ${odmiana(w.razem, 'wydarzenie', 'wydarzenia', 'wydarzeń')}: ${w.kategorie.map((k) => `${k.nazwa} ${k.ile}`).join(', ')}.${w.miesiace.length > 1 ? ` Najwięcej wypadło w miesiącu: ${szczyt.nazwa} (${szczyt.ile}).` : ''}`,
      w.najwazniejsze.length > 0 && punkty(w.najwazniejsze.map((x) => `${x.kiedy} ${x.tytul}`)))
  }
  if (b.projekty) {
    const p = b.projekty
    dodaj('projekty', 'Projekty',
      [`Zrealizowane projekty: ${p.lista.length}.`, p.uczestnicy && `Uczestnicy łącznie: ${l(p.uczestnicy)}.`, p.plan && `Budżet przyznany: ${zl(p.plan)}${p.wydane ? `, wydany: ${zl(p.wydane)}` : ''}.`].filter(Boolean).join(' '),
      punkty(p.lista.map((x) => [x.projekt, x.uczestnicy && odmiana(x.uczestnicy, 'uczestnik', 'uczestników', 'uczestników'), x.partnerzy_fin + x.partnerzy_barter > 0 && odmiana(x.partnerzy_fin + x.partnerzy_barter, 'partner', 'partnerów', 'partnerów')].filter(Boolean).join(', '))))
  }
  dodaj('rekrutacja', 'Rekrutacja', b.rekrutacje.length > 0 && punkty(b.rekrutacje.map((r) => `${r.sezon === 'jesien' ? 'Jesienna' : 'Wiosenna'} ${r.rok}: ${odmiana(r.zgloszenia, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń')}, ${odmiana(r.przyjeci, 'osoba przyjęta', 'osoby przyjęte', 'osób przyjętych')}`)))
  // Największe zmiany pierwsze - przy trzydziestu wskaźnikach reszta by je przykryła.
  const kpi = [...b.kpi].sort((x, y) => Math.abs(wzrost(y) ?? 0) - Math.abs(wzrost(x) ?? 0)).slice(0, MAKS_KPI)
  dodaj('kpi', `Wskaźniki ${zakres.okres}`, kpi.length > 0 && punkty(kpi.map((k) => `${k.nazwa}: ${l(k.teraz, 2)}${k.przedtem === null ? '' : ` (rok wcześniej ${l(k.przedtem, 2)})`}`)), b.kpi.length > MAKS_KPI && `Pozostałe wskaźniki (${b.kpi.length - MAKS_KPI}) są w Analityce.`)
  if (b.zadania && (b.zadania.zamkniete.length || b.zadania.etapy)) {
    dodaj('zadania', 'Działania strategiczne i operacyjne',
      `Zamknięto ${odmiana(b.zadania.zamkniete.length, 'zadanie', 'zadania', 'zadań')} i ${odmiana(b.zadania.etapy, 'etap', 'etapy', 'etapów')} pracy.${zakres.trwa && b.zadania.otwarte ? ` W toku: ${b.zadania.otwarte}.` : ''}`,
      b.zadania.zamkniete.length > 0 && punkty(b.zadania.zamkniete))
  }
  const d = b.dziennik
  if (d) dodaj('strategia', 'Strategia i nowości', d.cele.length > 0 && `Zrealizowane cele strategii:\n${punkty(d.cele)}`, d.innowacje.length > 0 && `Wprowadzone po raz pierwszy:\n${punkty(d.innowacje)}`)
  const kom = [
    b.skrzynka?.sprawy && `Skrzynka kontakt@: ${odmiana(b.skrzynka.sprawy, 'sprawa', 'sprawy', 'spraw')} z ostatnią wiadomością w tym okresie, załatwione: ${l(b.skrzynka.zalatwione)}.${b.skrzynka.organizacje ? ` Pisaliśmy z ${b.skrzynka.organizacje === 1 ? '1 organizacją' : `${l(b.skrzynka.organizacje)} organizacjami`}.` : ''}`,
    b.strony && `Strony Samorządu: ${odmiana(b.strony.klikniecia, 'wejście', 'wejścia', 'wejść')} z wyszukiwarki Google i ${odmiana(b.strony.wyswietlenia, 'wyświetlenie', 'wyświetlenia', 'wyświetleń')} w wynikach.${b.strony.najlepsza ? ` Najczęściej: ${b.strony.najlepsza.nazwa}.` : ''}`,
  ]
  dodaj('komunikacja', 'Komunikacja', ...kom)
  return s
}

export const wzrost = (k: { teraz: number; przedtem: number | null }) => (k.przedtem ? k.teraz / k.przedtem - 1 : null)
