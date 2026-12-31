import { jednaLiterowka, MIESIACE, naEdycje, naLiczbe, naMiesiac, naOkres, norm, okresMiesiaca, przesunOkres } from './komorki'
import type { Wartosc, WierszImportu, ZbiorImportu } from './typy'

export interface OpcjeRozpoznania {
  /** Rocznik, którego dotyczy tabela - z niego wynika okres dla „JWK 2025”. */
  okres: string
  /** Kategoria KPI dla wierszy, nad którymi nie ma znanego nagłówka. */
  kategoria: string
  /** Edycja dla listy osób bez takiej kolumny. */
  edycja: string
  /** Serie KPI, które już są - żeby „Graduetion” trafiło do „Graduation”. */
  serie: { kategoria: string; nazwa: string }[]
}

export interface Pominiety {
  nr: number
  tekst: string
  powod: string
}

export interface Rozpoznane {
  wiersze: WierszImportu[]
  pominiete: Pominiety[]
  /** Rocznik wyczytany z samej tabeli; `null`, gdy go nie widać. */
  okresZTabeli: string | null
  /** Są wiersze KPI, którym kategorię nadała opcja, a nie tabela. */
  bezKategorii: boolean
  /** Są osoby bez edycji w tabeli. */
  bezEdycji: boolean
}

type Kolumna = { pole: string } | { okres: string }

/** Kolejność ma znaczenie: pierwsze trafienie wygrywa. */
const NAGLOWKI: [RegExp, string][] = [
  [/^(imie|nazwisko|czlonek|osoba)/, 'imie_nazwisko'],
  [/^(edycja|rekrutacja|kohorta)$/, 'edycja'],
  [/^(rok akademicki|okres|rocznik)$/, 'okres'],
  [/^sezon$/, 'sezon'],
  [/zgloszen|zgloszonych|aplikacji/, 'zgloszenia'],
  [/przyjet|przyjeci/, 'przyjeci'],
  [/^(liczebnosc|liczba (czlonkow|osob))/, 'n_czlonkow'],
  [/^sredni|^avg/, 'avg_retention_sem'],
  [/^(najdluzsz|max)/, 'max_retention_sem'],
  [/^w toku/, 'in_progress'],
  [/^(projekt|nazwa projektu)$/, 'projekt'],
  [/^(obszar|komisja)$/, 'obszar'],
  [/^(budzet )?(wydan|wykorzystan|wykonan)|budzet wyd|^koszt/, 'budzet_wydany'],
  [/budzet|przyznan/, 'budzet_plan'],
  [/przedluz/, 'przedluzenia'],
  [/aplikuj/, 'aplikujacy'],
  [/uczestni/, 'uczestnicy'],
  [/barter/, 'partnerzy_barter'],
  [/partner|sponsor/, 'partnerzy_fin'],
  [/^(problem|uwagi)/, 'problemy'],
  [/^status$/, 'status'],
  [/^aktywny przez/, 'zakonczyl_po'],
  [/semestrow.*aktywny|^aktywnosc/, 'semestry'],
  [/^kategoria$/, 'kategoria'],
  [/^(nazwa|metryka|wskaznik)$/, 'nazwa'],
  [/^wartosc$/, 'wartosc'],
]

const SEKCJE: [RegExp, string][] = [
  [/\bsks\b/, 'SKS'],
  [/zapis.*wydarzen/, 'Wydarzenia'],
  [/ankiet/, 'Ankieta'],
  [/koordynator/, 'Koordynatorzy'],
]

/** Wiersze, które arkusz KPI liczy sam - nie ma w nich danych. */
const POMOCNICZE = /^(wzrost|stosunek|liczba|miesiac|suma|razem|srednia|srednio|max|kpi ogolne|-?ilosc zglosz|n\/a|lp)/
const STATUSY = ['aktywny', 'wspierający', 'alumn', 'zawieszone', 'nieaktywny']

function naKolumne(k: string): Kolumna | null {
  const o = naOkres(k)
  // „2526” jako nagłówek kolumny to za mało - równie dobrze może być liczbą.
  if (o && k.includes('/')) return { okres: o }
  const n = norm(k)
  const f = NAGLOWKI.find(([r]) => r.test(n))
  return f ? { pole: f[1] } : null
}

function zbiorNaglowka(kol: (Kolumna | null)[]): ZbiorImportu | null {
  const pola = new Set(kol.flatMap((k) => (k && 'pole' in k ? [k.pole] : [])))
  const okresy = kol.some((k) => k && 'okres' in k)
  if (pola.has('imie_nazwisko')) return 'czlonkowie'
  if (pola.has('projekt') && pola.size > 1) return 'projekty'
  if (pola.has('edycja') && (pola.has('avg_retention_sem') || pola.has('n_czlonkow'))) return 'kohorty'
  if (pola.has('edycja') && (pola.has('zgloszenia') || pola.has('przyjeci'))) return 'rekrutacje'
  if (pola.has('wartosc') && pola.has('nazwa')) return 'kpi'
  if (okresy && (pola.has('nazwa') || pola.has('kategoria') || !kol[0])) return 'kpi'
  return null
}

interface Pomiar {
  kategoria: string
  nazwa: string
  okres: string | null
  /** Rok z nazwy, gdy okres trzeba dopiero ustalić. */
  rok: number | null
  wartosc: number | null
}

export function rozpoznaj(tabela: string[][], o: OpcjeRozpoznania): Rozpoznane {
  const wiersze: WierszImportu[] = []
  const pominiete: Pominiety[] = []
  const pomiary: Pomiar[] = []
  const okresy = new Set<string>()
  let naglowek: { zbior: ZbiorImportu; kolumny: (Kolumna | null)[] } | null = null
  let sekcja: string | null = null
  let bezKategorii = false
  let bezEdycji = false
  const okresKolumny = new Map<number, string>()

  const kategoria = () => {
    if (!sekcja) bezKategorii = true
    return sekcja ?? o.kategoria
  }
  const rekrutacja = (e: NonNullable<ReturnType<typeof naEdycje>>, zgloszenia: number | null, przyjeci: number | null) =>
    wiersze.push({ zbior: 'rekrutacje', pola: bezPustych({ ...e, zgloszenia, przyjeci }) })

  tabela.forEach((komorki, i) => {
    const pelne = komorki.filter(Boolean)
    if (!pelne.length) return
    const pomin = (powod: string) => pominiete.push({ nr: i + 1, tekst: pelne.join(' | ').slice(0, 80), powod })

    const kolumny = komorki.map(naKolumne)
    const zbior = zbiorNaglowka(kolumny)
    // Nagłówek nie ma liczb - inaczej wiersz „Projekt | 12” zostałby wzięty za kolumny.
    if (zbior && pelne.length > 1 && !pelne.some((k) => naLiczbe(k) !== null)) {
      naglowek = { zbior, kolumny }
      for (const k of kolumny) if (k && 'okres' in k) okresy.add(k.okres)
      return
    }

    if (pelne.length === 1 && naLiczbe(pelne[0]) === null) {
      const n = norm(pelne[0])
      const s = SEKCJE.find(([r]) => r.test(n))
      const wartoscLubMiesiac = naMiesiac(pelne[0]) || naEdycje(pelne[0]) || / 20\d\d$/.test(n)
      if (s && !wartoscLubMiesiac) {
        sekcja = s[1]
        naglowek = null
        okresKolumny.clear()
        return
      }
      if (/przyjeci dzialacze/.test(n)) { naglowek = null; return }
      if (POMOCNICZE.test(n)) return
      if (!naglowek && !wartoscLubMiesiac) return pomin('sam tekst, bez liczby')
    }

    if (naglowek) {
      const w = zNaglowkiem(naglowek, komorki, o, sekcja)
      if (w === 'edycja') bezEdycji = true
      else if (typeof w === 'string') return pomin(w)
      else {
        if (w.bezKategorii) bezKategorii = true
        if (w.bezEdycji) bezEdycji = true
        wiersze.push(...w.wiersze)
      }
      return
    }

    // „Miesiąc / 2425” nad kolumną mówi o roku pewniej niż daty pod spodem.
    let naglowekMiesiecy = false
    komorki.forEach((k, c) => {
      const m = /^miesiac.*?(\d{4}|\d\d\/\d\d)$/.exec(norm(k))
      const okres = m && naOkres(m[1])
      if (okres) {
        okresKolumny.set(c, okres)
        okresy.add(okres)
        naglowekMiesiecy = true
      }
    })
    if (naglowekMiesiecy || POMOCNICZE.test(norm(pelne[0]))) return

    let cos = false
    for (let c = 0; c < komorki.length; c++) {
      const nazwa = komorki[c]
      if (!nazwa || naLiczbe(nazwa) !== null) continue
      const n = norm(nazwa)
      if (n === 'n/a' || n.startsWith('#')) continue
      const e = naEdycje(nazwa)
      if (e) {
        cos = true
        const [z, p] = [naLiczbe(komorki[c + 1] ?? ''), naLiczbe(komorki[c + 2] ?? '')]
        if (z !== null || p !== null) rekrutacja(e, z, p)
        else pomin('brak liczb')
        break
      }
      const wartosc = naLiczbe(komorki[c + 1] ?? '')
      const m = naMiesiac(nazwa)
      if (m) {
        cos = true
        const okres = okresKolumny.get(c) ?? (m.rok ? okresMiesiaca(m.miesiac, m.rok) : o.okres)
        if (m.rok || okresKolumny.has(c)) okresy.add(okres)
        pomiary.push({ kategoria: sekcja ?? 'SKS', nazwa: MIESIACE[m.miesiac - 1], okres, rok: null, wartosc })
        continue
      }
      const x = /^(.*?)\s*(20\d\d\s*\/\s*(?:20)?\d\d|\d\d\/\d\d|20\d\d)?$/.exec(nazwa.trim())!
      const okres = x[2] ? naOkres(x[2]) : null
      if (okres) okresy.add(okres)
      if (wartosc === null && !x[2]) continue
      cos = true
      const kat = kategoria()
      const czysta = kat === 'Ankieta' ? x[1].replace(/^ankieta\s+/i, '') : x[1]
      pomiary.push({ kategoria: kat, nazwa: czysta.replace(/\s+/g, ' ').trim(), okres: okres ?? (x[2] ? null : o.okres), rok: okres || !x[2] ? null : Number(x[2]), wartosc })
    }
    if (!cos) pomin('nie rozpoznano danych')
  })

  wiersze.push(...zPomiarow(pomiary, o))
  return {
    wiersze: bezPowtorzen(wiersze.map((w) => doIstniejacej(w, o.serie))),
    pominiete,
    okresZTabeli: [...okresy].sort().at(-1) ?? null,
    bezKategorii,
    bezEdycji,
  }
}

const bezPustych = (p: Record<string, Wartosc | null | undefined>) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== undefined && v !== '')) as Record<string, Wartosc>

/**
 * „JWK 2024” i „JWK 2025” to dwie kolejne edycje: późniejsza należy do rocznika
 * tabeli. Sam rok nie wystarcza, bo Gala 2025 (wiosna) to 2024/2025, a JWK 2025
 * (jesień) już 2025/2026.
 */
function zPomiarow(pomiary: Pomiar[], o: OpcjeRozpoznania): WierszImportu[] {
  const lata = new Map<string, number>()
  const klucz = (p: Pomiar) => `${p.kategoria}|${norm(p.nazwa)}`
  for (const p of pomiary) if (p.rok) lata.set(klucz(p), Math.max(lata.get(klucz(p)) ?? 0, p.rok))
  const start = Number(o.okres.slice(0, 4))
  return pomiary.flatMap((p): WierszImportu[] => {
    if (p.wartosc === null) return []
    const baza = { kategoria: p.kategoria, nazwa: p.nazwa, wartosc: p.wartosc }
    if (p.okres) return [{ zbior: 'kpi', pola: { ...baza, okres: p.okres } }]
    const ostatni = lata.get(klucz(p))!
    if (ostatni !== start && ostatni !== start + 1) {
      return [{ zbior: 'kpi', pola: { ...baza, okres: '' }, blad: `rok ${p.rok} nie pasuje do rocznika ${o.okres} - zmień rocznik tabeli` }]
    }
    return [{ zbior: 'kpi', pola: { ...baza, okres: przesunOkres(o.okres, p.rok! - ostatni) }, uwaga: `w tabeli: ${p.nazwa} ${p.rok}` }]
  })
}

function zNaglowkiem(
  n: { zbior: ZbiorImportu; kolumny: (Kolumna | null)[] },
  komorki: string[],
  o: OpcjeRozpoznania,
  sekcja: string | null,
): { wiersze: WierszImportu[]; bezKategorii?: boolean; bezEdycji?: boolean } | string {
  const p: Record<string, string> = {}
  n.kolumny.forEach((k, c) => { if (k && 'pole' in k && !p[k.pole]) p[k.pole] = komorki[c] ?? '' })
  const l = (pole: string) => (p[pole] === undefined ? null : naLiczbe(p[pole]))

  if (n.zbior === 'rekrutacje' || n.zbior === 'kohorty') {
    const e = naEdycje(p.edycja ?? '')
    if (!e) return 'nie wiem, która to edycja'
    if (n.zbior === 'rekrutacje') return { wiersze: [{ zbior: 'rekrutacje', pola: bezPustych({ ...e, zgloszenia: l('zgloszenia'), przyjeci: l('przyjeci') }) }] }
    const toku = norm(p.in_progress ?? '')
    return {
      wiersze: [{
        zbior: 'kohorty',
        pola: bezPustych({
          ...e, n_czlonkow: l('n_czlonkow'), avg_retention_sem: l('avg_retention_sem'), max_retention_sem: l('max_retention_sem'),
          in_progress: toku ? /^(tak|prawda|true|1|x)$/.test(toku) : null,
        }),
      }],
    }
  }

  if (n.zbior === 'projekty') {
    if (!p.projekt) return 'brak nazwy projektu'
    const liczby = ['budzet_plan', 'budzet_wydany', 'przedluzenia', 'aplikujacy', 'uczestnicy', 'partnerzy_fin', 'partnerzy_barter']
    const okresTabeli = naOkres(p.edycja || p.okres || '')
    // „Zgłoszenia” przy projekcie to jego aplikujący.
    const pola = bezPustych({ projekt: p.projekt, edycja: okresTabeli ?? o.okres, obszar: p.obszar, problemy: p.problemy, ...Object.fromEntries(liczby.map((x) => [x, l(x)])) })
    if (pola.aplikujacy === undefined && l('zgloszenia') !== null) pola.aplikujacy = l('zgloszenia')!
    const zle = liczby.filter((x) => p[x] && l(x) === null && norm(p[x]) !== 'n/a' && p[x] !== '-')
    return { wiersze: [{ zbior: 'projekty', pola, ...(zle.length ? { blad: `to nie liczba: ${zle.map((x) => p[x]).join(', ')}` } : {}) }] }
  }

  if (n.zbior === 'czlonkowie') {
    const imie = (p.imie_nazwisko ?? '').replace(/\s+/g, ' ').trim()
    if (!imie || naLiczbe(imie) !== null || POMOCNICZE.test(norm(imie))) return 'to nie osoba'
    const e = naEdycje(p.edycja ?? '') ?? naEdycje(o.edycja)
    const semestry = l('semestry') ?? l('zakonczyl_po')
    const podany = STATUSY.find((s) => norm(s) === norm(p.status ?? '')) ?? (l('zakonczyl_po') !== null ? 'nieaktywny' : null)
    // „nieaktywny” znaczy u nas „odpadł od razu”. Kto ma za sobą semestry, jest alumnem.
    const status = podany === 'nieaktywny' && semestry ? 'alumn' : podany
    const pola = bezPustych({ kohorta_edycja: e?.edycja, imie_nazwisko: imie, status, aktywnosc: semestry === null ? null : Array<number>(Math.min(20, Math.max(0, Math.round(semestry)))).fill(1) })
    return { wiersze: [{ zbior: 'czlonkowie', pola, ...(e ? {} : { blad: 'wybierz edycję, z której są te osoby' }) }], bezEdycji: !naEdycje(p.edycja ?? '') }
  }

  // KPI: długi format albo rok w każdej kolumnie.
  const nazwa = (p.nazwa ?? komorki[n.kolumny.findIndex((k) => !k)] ?? '').trim()
  if (!nazwa) return 'brak nazwy'
  if (POMOCNICZE.test(norm(nazwa))) return 'wiersz wyliczany'
  const kat = p.kategoria || sekcja || o.kategoria
  const bezKategorii = !p.kategoria && !sekcja
  if (p.wartosc !== undefined) {
    const w = l('wartosc')
    if (w === null) return 'brak wartości'
    return { bezKategorii, wiersze: [{ zbior: 'kpi', pola: { kategoria: kat, nazwa, okres: naOkres(p.okres ?? '') ?? (p.okres || o.okres), wartosc: w } }] }
  }
  const punkty = n.kolumny.flatMap((k, c): WierszImportu[] => {
    const w = k && 'okres' in k ? naLiczbe(komorki[c] ?? '') : null
    return w === null ? [] : [{ zbior: 'kpi', pola: { kategoria: kat, nazwa, okres: (k as { okres: string }).okres, wartosc: w } }]
  })
  return punkty.length ? { bezKategorii, wiersze: punkty } : 'brak wartości'
}

/** Ta sama metryka pod minimalnie inną nazwą rozerwałaby historię na dwie serie. */
function doIstniejacej(w: WierszImportu, serie: OpcjeRozpoznania['serie']): WierszImportu {
  if (w.zbior !== 'kpi') return w
  const kat = String(w.pola.kategoria)
  const nazwa = String(w.pola.nazwa)
  const wKategorii = serie.filter((s) => norm(s.kategoria) === norm(kat))
  const s = wKategorii.find((x) => norm(x.nazwa) === norm(nazwa))
    ?? (nazwa.length >= 6 ? wKategorii.find((x) => jednaLiterowka(norm(x.nazwa), norm(nazwa))) : undefined)
  if (!s) return wKategorii.length ? { ...w, pola: { ...w.pola, kategoria: wKategorii[0].kategoria } } : w
  const inna = s.nazwa !== nazwa
  return { ...w, pola: { ...w.pola, kategoria: s.kategoria, nazwa: s.nazwa }, ...(inna ? { uwaga: `w tabeli: ${nazwa}` } : {}) }
}

/** Powtórzone wiersze z tą samą treścią znikają; sprzeczne zostają oba z błędem. */
function bezPowtorzen(wiersze: WierszImportu[]): WierszImportu[] {
  const byly = new Map<string, WierszImportu>()
  const wynik: WierszImportu[] = []
  for (const w of wiersze) {
    const k = kluczImportu(w)
    const b = byly.get(k)
    if (!b || w.blad) {
      if (!w.blad) byly.set(k, w)
      wynik.push(w)
    } else if (JSON.stringify(b.pola) !== JSON.stringify(w.pola)) {
      const blad = 'ta sama pozycja jest w tabeli dwa razy z innymi danymi'
      b.blad = blad
      wynik.push({ ...w, blad })
    }
  }
  return wynik
}

export function kluczImportu(w: Pick<WierszImportu, 'zbior' | 'pola'>): string {
  const p = w.pola
  const pola = w.zbior === 'kpi' ? [p.kategoria, p.nazwa, p.okres] : w.zbior === 'projekty' ? [p.projekt, p.edycja] : w.zbior === 'czlonkowie' ? [p.kohorta_edycja, p.imie_nazwisko] : [p.edycja]
  return [w.zbior, ...pola.map((x) => norm(String(x ?? '')))].join('|')
}
