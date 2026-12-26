import type { Bilans } from '@/lib/sprawozdanie/bilans'
import { odmiana, wzrost } from '@/lib/sprawozdanie/szkic'
import type { Zakres } from '@/lib/sprawozdanie/zakres'

export const KLIPY = ['start', 'ludzie', 'scena', 'rekord', 'final'] as const
export type Klip = (typeof KLIPY)[number]

/** Jedno ujęcie filmu: klip w tle i to, co na nim wjeżdża. */
export interface Ujecie {
  id: string
  klip: Klip
  nad: string
  tytul: string
  liczba?: { wartosc: number; miejsca: number; przed?: string; jednostka: string }
  opis?: string
  slupki?: { nazwa: string; ile: number; szczyt: boolean }[]
  finalowe?: { wartosc: number; podpis: string }[]
}

/** Muzyka ma 75 sekund - dziewięć ujęć mieści się z wybrzmieniem. */
export const UJECIE_MS = 8000
/** Poniżej tego wzrost jest przypadkiem (z 1 na 2 osoby to „+100%”). */
const MIN_REKORDU = 10

const po = (n: number, a: string, b: string, c: string) => odmiana(n, a, b, c).replace(/^[\d\s\u00a0\u202f]+/, '')

export function ujecia(zakres: Zakres, b: Bilans): Ujecie[] {
  const u: Ujecie[] = [{ id: 'start', klip: 'start', nad: 'Samorząd Studentów UEW', tytul: zakres.id.length === 4 ? `Nasz rok ${zakres.okres}` : zakres.nazwa, opis: zakres.trwa ? 'To, co zrobiliśmy dotąd' : 'Zobaczcie, co razem zrobiliśmy' }]

  const przyjeci = b.rekrutacje.reduce((s, r) => s + r.przyjeci, 0)
  const zgloszenia = b.rekrutacje.reduce((s, r) => s + r.zgloszenia, 0)
  if (przyjeci) u.push({ id: 'ludzie', klip: 'ludzie', nad: 'Ludzie', tytul: 'Tylu nowych działaczy dołączyło', liczba: { wartosc: przyjeci, miejsca: 0, jednostka: po(przyjeci, 'osoba', 'osoby', 'osób') }, opis: zgloszenia > przyjeci ? `Wybranych spośród ${zgloszenia} zgłoszeń` : undefined })

  const w = b.wydarzenia
  if (w?.razem) {
    const szczyt = Math.max(...w.miesiace.map((m) => m.ile))
    const najlepszy = w.miesiace.find((m) => m.ile === szczyt)!
    u.push({
      id: 'wydarzenia', klip: 'scena', nad: 'Kalendarz', tytul: 'Tyle razy coś się działo',
      liczba: { wartosc: w.razem, miejsca: 0, jednostka: po(w.razem, 'wydarzenie', 'wydarzenia', 'wydarzeń') },
      ...(w.miesiace.length > 1 ? { opis: `Najgorętszy miesiąc: ${najlepszy.nazwa}`, slupki: w.miesiace.map((m) => ({ ...m, szczyt: m === najlepszy })) } : {}),
    })
  }

  const projekt = b.projekty?.lista.reduce((a, p) => (p.uczestnicy > a.uczestnicy ? p : a))
  if (projekt?.uczestnicy) u.push({ id: 'projekt', klip: 'ludzie', nad: 'Największy projekt', tytul: projekt.projekt, liczba: { wartosc: projekt.uczestnicy, miejsca: 0, jednostka: po(projekt.uczestnicy, 'uczestnik', 'uczestników', 'uczestników') } })

  const rekord = b.kpi.filter((k) => k.teraz >= MIN_REKORDU && (wzrost(k) ?? 0) > 0).sort((x, y) => wzrost(y)! - wzrost(x)!)[0]
  if (rekord) u.push({ id: 'rekord', klip: 'rekord', nad: 'Największy skok', tytul: rekord.nazwa, liczba: { wartosc: Math.round(wzrost(rekord)! * 100), miejsca: 0, przed: '+', jednostka: '%' }, opis: `Z ${rekord.przedtem!.toLocaleString('pl-PL')} na ${rekord.teraz.toLocaleString('pl-PL')}` })

  const z = b.zadania?.zamkniete.length ?? 0
  if (z) u.push({ id: 'zadania', klip: 'start', nad: 'Robota wykonana', tytul: 'Doprowadzone do końca', liczba: { wartosc: z, miejsca: 0, jednostka: po(z, 'zadanie', 'zadania', 'zadań') }, opis: b.zadania!.etapy > z ? `Po drodze ${odmiana(b.zadania!.etapy, 'etap', 'etapy', 'etapów')}` : undefined })
  if (b.skrzynka?.sprawy) u.push({ id: 'sprawy', klip: 'ludzie', nad: 'Korespondencja', tytul: 'Tyle spraw przeszło przez naszą skrzynkę', liczba: { wartosc: b.skrzynka.sprawy, miejsca: 0, jednostka: po(b.skrzynka.sprawy, 'sprawa', 'sprawy', 'spraw') } })
  if (b.strony?.klikniecia) u.push({ id: 'strony', klip: 'rekord', nad: 'W sieci', tytul: 'Tyle razy trafiono do nas z Google', liczba: { wartosc: b.strony.klikniecia, miejsca: 0, jednostka: po(b.strony.klikniecia, 'wejście', 'wejścia', 'wejść') }, opis: b.strony.najlepsza ? `Najczęściej na: ${b.strony.najlepsza.nazwa}` : undefined })

  const finalowe = [
    przyjeci && { wartosc: przyjeci, podpis: 'nowych działaczy' },
    w?.razem && { wartosc: w.razem, podpis: po(w.razem, 'wydarzenie', 'wydarzenia', 'wydarzeń') },
    z && { wartosc: z, podpis: `${po(z, 'zadanie zamknięte', 'zadania zamknięte', 'zadań zamkniętych')}` },
  ].filter((x): x is { wartosc: number; podpis: string } => !!x)
  u.push({ id: 'final', klip: 'final', nad: zakres.okres, tytul: zakres.trwa ? 'Ciąg dalszy nastąpi' : 'Dziękujemy', finalowe, opis: 'Samorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu' })
  return u
}
