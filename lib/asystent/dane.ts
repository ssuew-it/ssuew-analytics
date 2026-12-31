import { gasList } from '@/lib/gas/client'
import { obrazPlanera } from '@/lib/planer/obraz'
import { odprawaRef, propozycjeRef, ustawieniaAsystentaRef } from '@/lib/firebase/admin'
import { kolejnySemestr } from '@/lib/planer/semestry'
import { SESJA_WYLACZONA, type StanSesjiWspolnej } from '@/lib/planer/stan'
import { dzisWarszawa } from '@/lib/czas'
import type { Wydarzenie } from '@/lib/planer/typy'
import type { Czlonek, Kohorta, KpiMetric, Nabor, Projekt, Rekrutacja } from '@/types'
import type { Rola } from '@/lib/auth/role'
import type { WynikStrony } from '@/lib/strony/model'
import { czytajUstawienia, liczniki, obrazSkrzynki } from '@/lib/skrzynka/dane'
import type { LicznikiSkrzynki, ObrazSkrzynki } from '@/lib/skrzynka/typy'
import { czytajKsiege } from '@/lib/dziennik/dane'
import { obrazDziennika, type PozycjaDziennikaAsystenta } from '@/lib/dziennik/obraz'
import { czytajZadania } from '@/lib/orbita/dane'
import { obrazOrbity, type ObrazOrbity } from '@/lib/orbita/obraz'
import type { Data } from '@/lib/planer/trwanie'
import { zbudujKontekst, type DaneProjektu, type KontekstProjektu } from './kontekst'
import { INSTRUKCJA_ODPRAWY, SCHEMAT_ODPRAWY, najblizszeDni, sprawdzOdprawe, wiadomoscOdprawy, type ZapisanaOdprawa } from './odprawa'
import { BladAsystenta, type OdpowiedzGemini, type Wariant } from './gemini'
import { modelPodlaczony } from './model'
import { zapytajZeSprawdzeniem } from './sprawdzanie'
import { kohortyZLudzi } from '@/lib/retencja/zLudzi'
import { GODZINA_MS, czyOdswiezyc, sladKontekstu } from './odswiezanie'

export interface DaneArkusza {
  rekrutacje: Rekrutacja[]
  kohorty: Kohorta[]
  punkty: KpiMetric[]
  projekty: Projekt[]
  nabory?: Nabor[]
  czlonkowie: Czlonek[]
  /** Czas odpowiedzi arkusza; `null`, gdy wszystkie zakładki zawiodły. */
  czasMs: number | null
  /** Nazwy zakładek, których nie dało się odczytać - ich listy są puste, ale to nie zero. */
  zawiodly: string[]
}

export interface StanPlanera {
  wydarzenia: Wydarzenie[]
  sesja: StanSesjiWspolnej
  sklad: string[]
  propozycje: number
  ok: boolean
  /** Semestr, w którym czekają propozycje - inny niż bieżący, gdy zarząd planuje naprzód. */
  semestrPropozycji?: string
}

/** Arkusz - wolny (1-3 s przy pustym cache), nigdy nie rzuca. */
export async function pobierzArkusz(): Promise<DaneArkusza> {
  const start = Date.now()
  const zepsute = new Set<string>()
  const bezpiecznie = <T,>(nazwa: string, p: Promise<T[]>) => p.catch((e) => {
    console.error(`[arkusz] ${nazwa}:`, e)
    zepsute.add(nazwa)
    return [] as T[]
  })
  const [rekrutacje, kohorty, punkty, projekty, nabory, czlonkowie] = await Promise.all([
    bezpiecznie('Rekrutacje', gasList('rekrutacje')),
    bezpiecznie('Retencja', gasList('kohorty')),
    bezpiecznie('KPI', gasList('kpi_punkty')),
    bezpiecznie('Projekty', gasList('projekty')),
    bezpiecznie('Nabory', gasList('nabory')),
    bezpiecznie('Członkowie', gasList('czlonkowie')),
  ])
  // Kolejność stała, a nie kolejność awarii - od listy zależy ślad odprawy.
  const zawiodly = ['Rekrutacje', 'Retencja', 'KPI', 'Projekty', 'Nabory', 'Członkowie'].filter((n) => zepsute.has(n))
  return { rekrutacje, kohorty: zepsute.has('Retencja') ? [] : kohortyZLudzi(kohorty, czlonkowie, rekrutacje, dzisWarszawa(new Date())), punkty, projekty, nabory, czlonkowie, zawiodly, czasMs: zawiodly.length === 6 ? null : Date.now() - start }
}

/**
 * Planer z Firestore - szybki, nigdy nie rzuca. Propozycje liczymy tylko
 * właścicielowi. Razem z następnym semestrem: pod koniec lutego „najbliższe
 * 21 dni” to już marzec, a planowanie kolejnych miesięcy zaczyna się wcześniej.
 */
export async function pobierzPlaner(semestrId: string, rola: Rola): Promise<StanPlanera> {
  const semestry = [semestrId, kolejnySemestr(semestrId, 1)?.id].filter((x): x is string => !!x)
  const [obraz, propozycje] = await Promise.all([
    Promise.all(semestry.map(obrazPlanera))
      .then((o) => ({
        wydarzenia: o.flatMap((x) => x.wydarzenia),
        sesja: (o.find((x) => x.sesja.wlaczony) ?? o[0]).sesja,
        sklad: o[0].sklad,
        ok: true,
      }))
      .catch((e) => {
        console.error('[planer] odczyt:', e)
        return { wydarzenia: [] as Wydarzenie[], sesja: SESJA_WYLACZONA, sklad: [] as string[], ok: false }
      }),
    rola === 'owner'
      ? Promise.all(semestry.map((id) => propozycjeRef(id).count().get().then((s) => s.data().count))).catch(() => [0])
      : Promise.resolve([0]),
  ])
  return {
    ...obraz,
    propozycje: propozycje.reduce((a, b) => a + b, 0),
    semestrPropozycji: semestry[propozycje.findIndex((n) => n > 0)] ?? semestrId,
  }
}

export function daneProjektu(
  a: DaneArkusza,
  p: StanPlanera,
  semestr: { id: string; nazwa: string },
  notatki: string[],
  strony: WynikStrony[],
  skrzynka: ObrazSkrzynki | null,
  dziennik: PozycjaDziennikaAsystenta[] | null,
  orbita: ObrazOrbity | null,
): DaneProjektu {
  return {
    rekrutacje: a.rekrutacje, kohorty: a.kohorty, punkty: a.punkty, projekty: a.projekty, nabory: a.nabory, czlonkowie: a.czlonkowie,
    semestr, wydarzenia: p.wydarzenia, sesja: p.sesja, sklad: p.sklad, propozycje: p.propozycje, notatki,
    strony: strony.flatMap((w) => (w.ok ? [w.dane] : [])),
    skrzynka,
    dziennik,
    orbita,
    braki: [...a.zawiodly, ...(p.ok ? [] : ['Planer'])],
  }
}

/** Kalendarz pracy Dziennika do obrazu projektu - nigdy nie rzuca, błąd = `null` w logach. */
export function pobierzObrazDziennika(dzis: Data): Promise<PozycjaDziennikaAsystenta[] | null> {
  return czytajKsiege()
    .then((k) => obrazDziennika(k, dzis))
    .catch((e) => {
      console.error('[asystent] dziennik:', e)
      return null
    })
}

/** Etapy Orbity do obrazu projektu - nigdy nie rzuca, błąd = `null` w logach. */
export function pobierzObrazOrbity(dzis: Data): Promise<ObrazOrbity | null> {
  return czytajZadania()
    .then((z) => obrazOrbity(z, dzis))
    .catch((e) => {
      console.error('[asystent] orbita:', e)
      return null
    })
}

/**
 * Skrzynka do obrazu projektu - nigdy nie rzuca: bez połączenia albo przy
 * błędzie sekcja jest `null`, a odprawa i czat działają dalej. Kokpit podaje
 * liczniki, które i tak pobrał dla kafelka.
 */
export async function pobierzObrazSkrzynki(teraz: number, l?: Promise<LicznikiSkrzynki | null>): Promise<ObrazSkrzynki | null> {
  // Przełącznik `asystent` (Skrzynka 4 §7.1) wyłącza też sekcję skrzynki w odprawie i czacie.
  const u = await czytajUstawienia().catch(() => null)
  if (u && !u.przelaczniki.asystent) return null
  return (l ?? liczniki(teraz))
    .then((x) => obrazSkrzynki(teraz, x))
    .catch((e) => {
      console.error('[asystent] skrzynka:', e)
      return null
    })
}

const naNiepewne = (x: unknown) => (Array.isArray(x) && x.length ? { niepewne: x.map(String) } : {})

/** Bez wyboru zostaje szybki - sprawdzony po polsku. */
export async function czytajWariant(): Promise<Wariant> {
  const d = (await ustawieniaAsystentaRef().get()).data()
  return d?.odprawa === 'mocny' ? 'mocny' : 'szybki'
}

export async function czytajOdprawe(): Promise<ZapisanaOdprawa | null> {
  const d = (await odprawaRef().get()).data()
  if (!d) return null
  const odprawa = sprawdzOdprawe(d.odprawa)
  if (!odprawa || typeof d.slad !== 'string' || typeof d.utworzono !== 'number') return null
  return { slad: d.slad, dzien: String(d.dzien ?? ''), utworzono: d.utworzono, model: String(d.model ?? ''), odprawa, ...naNiepewne(d.niepewne) }
}

/** Odprawa od wskazanego modelu, bez zapisu. Rzuca `BladAsystenta`. */
export async function ulozOdprawe(k: KontekstProjektu, wariant: Wariant, bezZapasu = false): Promise<Pick<ZapisanaOdprawa, 'odprawa' | 'model' | 'niepewne'> & Pick<OdpowiedzGemini, 'tokeny'>> {
  const { tekst, model, niepewne, tokeny } = await zapytajZeSprawdzeniem({
    instrukcja: INSTRUKCJA_ODPRAWY,
    wiadomosci: [{ rola: 'user', tekst: wiadomoscOdprawy(k) }],
    schemat: SCHEMAT_ODPRAWY,
    sprawdz: (x) => sprawdzOdprawe(x) !== null,
    wariant,
    bezZapasu,
  })
  let surowe: unknown
  try {
    surowe = JSON.parse(tekst)
  } catch {
    throw new BladAsystenta('format', 'Odprawa nie jest JSON-em')
  }
  const odprawa = sprawdzOdprawe(surowe)
  if (!odprawa) throw new BladAsystenta('format', 'Odprawa niezgodna ze schematem')
  if (!odprawa.dzis.length) odprawa.dzis = najblizszeDni(k)
  return { odprawa, model, ...naNiepewne(niepewne), ...(tokeny && { tokeny }) }
}

/** Pyta wybrany model, sprawdza odpowiedź i zapisuje. Rzuca `BladAsystenta`. */
export async function generujOdprawe(k: KontekstProjektu, teraz = Date.now()): Promise<ZapisanaOdprawa> {
  const wariant = await czytajWariant().catch(() => 'szybki' as const)
  const { odprawa, model, niepewne } = await ulozOdprawe(k, wariant)
  const zapis: ZapisanaOdprawa = { slad: sladKontekstu(k), dzien: k.meta.data, utworzono: teraz, model, odprawa, ...naNiepewne(niepewne) }
  await odprawaRef().set(zapis)
  return zapis
}

/**
 * Wołane z `after()` kokpitu - już po wysłaniu strony, więc Gemini nigdy nie
 * opóźnia wejścia. Nowa odprawa będzie widoczna przy następnym wejściu.
 * Nie rzuca: błąd w tle ma trafić do logów, nie wywrócić funkcji.
 */
export async function odswiezOdpraweWTle(w: {
  arkusz: Promise<DaneArkusza>
  planer: Promise<StanPlanera>
  zapisana: Promise<ZapisanaOdprawa | null>
  notatki: Promise<string[]>
  strony: Promise<WynikStrony[]>
  /**
   * Funkcja, nie obietnica: obraz skrzynki to do 120 odczytów. Liczymy go tylko,
   * gdy odprawy nie ma albo jest starsza niż godzina - także wtedy, gdy nowa
   * odprawa ostatecznie nie powstanie, bo dane się nie zmieniły.
   */
  skrzynka: () => Promise<ObrazSkrzynki | null>
  /** Kalendarz pracy Dziennika - jedno odczytanie księgi, wspólne z kafelkiem kokpitu. */
  dziennik: Promise<PozycjaDziennikaAsystenta[] | null>
  /** Etapy Orbity - jedno odczytanie zadań, wspólne z kafelkiem kokpitu. */
  orbita: Promise<ObrazOrbity | null>
  semestr: { id: string; nazwa: string }
  teraz: Date
}): Promise<void> {
  if (!modelPodlaczony()) return
  try {
    const zapisana = await w.zapisana
    // Pierwsza reguła `czyOdswiezyc` (`lib/asystent/odswiezanie.ts`): odprawa młodsza niż godzina zostaje.
    // Sprawdzona przed obrazem skrzynki, żeby nie czytać spraw na darmo.
    if (zapisana && w.teraz.getTime() - zapisana.utworzono < GODZINA_MS) return
    const [a, p, notatki, strony] = await Promise.all([w.arkusz, w.planer, w.notatki, w.strony])
    // Odprawa z dziurawych danych zastąpiłaby dobrą wczorajszą - poczekamy.
    if (a.czasMs === null || a.zawiodly.length || !p.ok) return
    const [skrzynka, dziennik, orbita] = await Promise.all([w.skrzynka(), w.dziennik, w.orbita])
    const k = zbudujKontekst(daneProjektu(a, p, w.semestr, notatki, strony, skrzynka, dziennik, orbita), dzisWarszawa(w.teraz))
    if (!czyOdswiezyc(zapisana, sladKontekstu(k), k.meta.data, w.teraz.getTime())) return
    await generujOdprawe(k, w.teraz.getTime())
  } catch (e) {
    console.error('[asystent] odprawa w tle:', e)
  }
}

export { zbudujKontekst }
