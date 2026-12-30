import type { StanPlanera } from '@/lib/asystent/dane'
import { polnocWarszawa } from '@/lib/czas'
import type { Decyzja } from '@/lib/nadzis/decyzje'
import { OBSZARY } from '@/lib/nadzis/obszary'
import type { ObszarNaDzis, PozycjaNaDzis } from '@/lib/nadzis/lista'
import { biezacy, zapas } from '@/lib/orbita/zapas'
import type { Zadanie } from '@/lib/orbita/typy'
import { koniec, poczatek, porownajDaty, przesunDate, type Data } from '@/lib/planer/trwanie'
import type { Wydarzenie } from '@/lib/planer/typy'
import type { LicznikiSkrzynki } from '@/lib/skrzynka/typy'
import type { WynikStrony } from '@/lib/strony/model'

export interface WierszRaportu {
  tytul: string
  szczegol: string
}

/** Raport do pokazania zarządowi: bez tematów maili ze Skrzynki - tylko ich liczba. */
export interface RaportTygodnia {
  od: Data
  do: Data
  zamkniete: WierszRaportu[]
  slizgaSie: WierszRaportu[]
  byloWKalendarzu: WierszRaportu[]
  przedNami: WierszRaportu[]
  skrzynka: { doOdpowiedzi: number; poTerminie: number } | null
  /** Kliknięcia z Google: ostatnie 7 dni danych wobec poprzednich 7. */
  strony: { teraz: number; przedtem: number } | null
  /** Ile innych spraw czeka na liście „Na dziś”, po module. */
  czeka: { obszar: ObszarNaDzis; ile: number }[]
  /** Sprawy odhaczone na liście „Na dziś” w tym tygodniu, po module, od największej. */
  odhaczone: { obszar: ObszarNaDzis; ile: number }[]
  zawiodly: string[]
}

export interface ZrodlaRaportu {
  dzis: Data
  zadania: Zadanie[] | null
  planer: StanPlanera
  liczniki: LicznikiSkrzynki | null
  strony: WynikStrony[] | null
  naDzis: PozycjaNaDzis[] | null
  decyzje: Decyzja[] | null
}

export const DNI_TYGODNIA = 7
const dwie = (n: number) => String(n).padStart(2, '0')
export const krotka = (d: Data) => `${dwie(d.dzien)}.${dwie(d.miesiac)}`
const dni = (n: number) => (n === 1 ? '1 dzień' : `${n} dni`)

function wydarzenia(lista: Wydarzenie[], od: Data, doDnia: Data): WierszRaportu[] {
  return lista
    .filter((w) => porownajDaty(koniec(w), od) >= 0 && porownajDaty(poczatek(w), doDnia) <= 0)
    .sort((a, b) => porownajDaty(poczatek(a), poczatek(b)) || (a.godzina ?? '').localeCompare(b.godzina ?? ''))
    .map((w) => ({
      tytul: w.tytul,
      szczegol: `${krotka(poczatek(w))}${w.dni > 1 ? `-${krotka(koniec(w))}` : ''}${w.godzina ? `, ${w.godzina}` : ''}`,
    }))
}

function strony(w: WynikStrony[] | null): RaportTygodnia['strony'] {
  let teraz = 0
  let przedtem = 0
  let pelne = false
  for (const x of w ?? []) {
    if (!x.ok || x.dane.sezonowa) continue
    const d = x.dane.dzienne.slice(-2 * DNI_TYGODNIA)
    // Krótsza historia zaniżyłaby poprzedni tydzień i udawała wzrost.
    if (d.length < 2 * DNI_TYGODNIA) continue
    pelne = true
    d.forEach((p, i) => (i < DNI_TYGODNIA ? (przedtem += p.klikniecia) : (teraz += p.klikniecia)))
  }
  return pelne ? { teraz, przedtem } : null
}

/** Obszar stoi na początku identyfikatora sprawy. Bierzemy tylko jego: reszta potrafi zawierać nazwiska. */
function odhaczone(decyzje: Decyzja[], odMs: number): RaportTygodnia['odhaczone'] {
  const ile = new Map<ObszarNaDzis, number>()
  for (const d of decyzje) {
    const obszar = d.id.split(':', 1)[0]
    if (d.rodzaj !== 'zrobione' || d.kiedy < odMs || !Object.hasOwn(OBSZARY, obszar)) continue
    ile.set(obszar as ObszarNaDzis, (ile.get(obszar as ObszarNaDzis) ?? 0) + 1)
  }
  return [...ile].map(([obszar, n]) => ({ obszar, ile: n })).sort((a, b) => b.ile - a.ile)
}

/** Ostatnie 7 dni razem z dzisiejszym i 7 następnych. */
export function raportTygodnia(z: ZrodlaRaportu): RaportTygodnia {
  const od = przesunDate(z.dzis, 1 - DNI_TYGODNIA)
  const odMs = polnocWarszawa(od)
  const zadania = z.zadania ?? []

  const zamkniete = zadania.flatMap((x) => {
    if (x.zamkniete !== null) return x.zamkniete >= odMs ? [{ kiedy: x.zamkniete, tytul: x.tytul, szczegol: 'całe zadanie zamknięte' }] : []
    const etapy = x.etapy.filter((e) => e.zamkniety !== null && e.zamkniety >= odMs)
    return etapy.length ? [{ kiedy: Math.max(...etapy.map((e) => e.zamkniety!)), tytul: x.tytul, szczegol: `etapy: ${etapy.map((e) => e.nazwa).join(', ')}` }] : []
  }).sort((a, b) => b.kiedy - a.kiedy).map(({ tytul, szczegol }) => ({ tytul, szczegol }))

  const slizgaSie = zadania
    .flatMap((x) => {
      const n = x.zamkniete === null ? zapas(x, z.dzis) : null
      const e = biezacy(x)
      return n !== null && n < 0 && e !== null ? [{ n, tytul: x.tytul, szczegol: `etap „${x.etapy[e].nazwa}”, spóźnione o ${dni(-n)}` }] : []
    })
    .sort((a, b) => a.n - b.n)
    .map(({ tytul, szczegol }) => ({ tytul, szczegol }))

  // Orbita i Skrzynka mają w raporcie własne miejsca.
  const poModule = new Map<ObszarNaDzis, number>()
  for (const p of z.naDzis ?? []) {
    if (p.obszar !== 'system' && p.obszar !== 'orbita' && p.obszar !== 'skrzynka') poModule.set(p.obszar, (poModule.get(p.obszar) ?? 0) + 1)
  }

  return {
    od,
    do: z.dzis,
    zamkniete,
    slizgaSie,
    byloWKalendarzu: wydarzenia(z.planer.wydarzenia, od, z.dzis),
    przedNami: wydarzenia(z.planer.wydarzenia, przesunDate(z.dzis, 1), przesunDate(z.dzis, DNI_TYGODNIA)),
    skrzynka: z.liczniki?.stan === 'polaczona' ? { doOdpowiedzi: z.liczniki.doOdpowiedzi, poTerminie: z.liczniki.poTerminie } : null,
    strony: strony(z.strony),
    czeka: [...poModule].map(([obszar, ile]) => ({ obszar, ile })),
    odhaczone: odhaczone(z.decyzje ?? [], odMs),
    zawiodly: [
      ...(z.zadania ? [] : ['Orbita']),
      ...(z.planer.ok ? [] : ['Sesja Operacyjna']),
      ...(z.liczniki ? [] : ['Skrzynka']),
      ...(z.strony ? [] : ['Strony']),
      ...(z.naDzis ? [] : ['Na dziś']),
      ...(z.decyzje ? [] : ['odhaczone sprawy']),
    ],
  }
}
