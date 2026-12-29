import { BladSkrzynki, ZAKRES_DYSKU, ZAKRES_KALENDARZA, ZAKRES_WYSYLKI, ZAKRES_ZMIAN, ZAKRESY_GMAILA, gmail as utworzGmail, odwolajToken, wymienKod, type Gmail } from './google'
import { odszyfruj, zaszyfruj } from './szyfr'
import {
  czytajSprawe, czytajSprawy, czytajStan, czytajUstawienia, pomijane, wszystkieSprawy, rozlaczStan, usunDaneSkrzynki, wezDzierzawe, zapiszStan, zapiszWynik,
  zwolnijDzierzawe, type StanSkrzynki,
} from './dane'
import { przygotujOdpowiedz, zbudujMail, type PlikWysylki } from './mime'
import { odczytajWatek } from './naglowki'
import type { WatekPelnyApi } from './tresc'
import { domena, drugaStrona, kontaktZAdresu, organizacjaZEmaila } from './kontakty'
import { kierunki, ocenSprawe } from './statusy'
import { czyFormularz } from './formularz'
import { kategorieZEtykiet, klasyfikuj } from './klasyfikacja'
import { ocenPrzekazanie, stanZPrzekazaniem, type StanPrzekazania } from './przekazanie'
import { trybDzialania } from './dzialania'
import { czasySprawy } from './statystyki'
import { DOMYSLNA_KLASYFIKACJA, DOMYSLNA_ZWROTKA, DOMYSLNE_PRZELACZNIKI } from './domyslne'
import { czyChroniony, czyPusty, czyZalega, decyzjaCzlowieka, doPominieciaZReguly, odczytajEtykiety, opisPlanu, planEtykiet, stanPoPlanie, takSamoWGmailu } from './etykiety'
import { NADAWCA, ponumeruj, wykonajPlany, wyslijZwrotki, type DoWykonania } from './wykonanie'
import { PREFIKS_TEMATU, PREFIKS_TEMATU_IT } from '@/lib/nadzis/tresc'
import { WERSJA_DANYCH, type PozycjaUzgodnienia, type Przelaczniki, type StanSprawy, type Status, type Kontakt, type Organizacja, type Sprawa, type WatekZGmaila, type WynikSynchronizacji } from './typy'

export const ZAPYTANIE_IMPORTU = 'newer_than:365d'
const RUNDY = 3
const ROWNOLEGLE = 10
const MAKS_PRZEGLADU = 500

export function nasz(): string {
  const e = process.env.DECK_OWNER_EMAIL
  if (!e) throw new BladSkrzynki('konfiguracja', 'Brak DECK_OWNER_EMAIL')
  return e.toLowerCase()
}

function temat(): string {
  const t = process.env.SKRZYNKA_TEMAT
  if (!t) throw new BladSkrzynki('konfiguracja', 'Brak SKRZYNKA_TEMAT')
  return t
}

const gmailZeStanu = (s: StanSkrzynki) => utworzGmail(odszyfruj(s.token))

/** Przełączniki z Ustawień; nieczytelne - wartości bezpieczne (synchronizacja działa, tryb próbny włączony). */
export async function przelaczniki(): Promise<Przelaczniki> {
  return (await czytajUstawienia().catch(() => null))?.przelaczniki ?? DOMYSLNE_PRZELACZNIKI
}

/** Poranny mail „Na dziś” wysyła sam D.E.C.K. - to nie jest sprawa do obsługi. */
const czyPorannyMail = (w: WatekZGmaila, my: string) =>
  w.wiadomosci[0].od?.email.toLowerCase() === my && [PREFIKS_TEMATU, PREFIKS_TEMATU_IT].some((p) => w.wiadomosci[0].temat.startsWith(p))

/** Kilka zapytań do Gmaila naraz, ale nie sto - limit Gmail API liczy się na minutę. */
async function poKilka<T, W>(lista: T[], f: (x: T) => Promise<W>): Promise<W[]> {
  const wynik: W[] = []
  for (let i = 0; i < lista.length; i += ROWNOLEGLE) wynik.push(...(await Promise.all(lista.slice(i, i + ROWNOLEGLE).map(f))))
  return wynik
}

/** Odwołany dostęp oznaczamy w stanie - kafelek i panel powiedzą „rozłączona”. */
export async function zRozlaczeniem<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f()
  } catch (e) {
    if (e instanceof BladSkrzynki && e.rodzaj === 'rozlaczona') await zapiszStan({ polaczona: false })
    throw e
  }
}

/** Klient Gmaila połączonej skrzynki - do tras panelu (treść, załącznik, wyszukiwanie). */
export async function klientGmaila(): Promise<Gmail> {
  const stan = await czytajStan()
  if (!stan?.polaczona) throw new BladSkrzynki('rozlaczona', 'Skrzynka nie jest połączona')
  return gmailZeStanu(stan)
}

/**
 * Nazwy etykiet po ID. Błąd Gmaila nie zatrzymuje synchronizacji: `null` -
 * nazw nie znamy, więc sprawy zachowują dotychczasowe `kategorieWGmailu`
 * (pusta mapa udawałaby, że ręcznych etykiet nie ma).
 */
export async function nazwyEtykiet(g: Gmail): Promise<Map<string, string> | null> {
  try {
    return new Map(((await g.etykiety()).labels ?? []).map((l) => [l.id, l.name]))
  } catch (e) {
    console.error('[skrzynka] etykiety:', e)
    return null
  }
}

/**
 * Pobiera wątki, przepuszcza przez automat statusów, klasyfikator i przekazania, zapisuje.
 * `przeliczenie` (Skrzynka 4 §7.4): tylko nowe pola, bez liczenia statusów od zera - poza
 * przekazaniem i nieodpisanym formularzem. Zwraca liczbę zapisanych spraw.
 */
export async function przetworzWatki(
  g: Gmail,
  ids: string[],
  k: { teraz: number; import: boolean; przeliczenie?: boolean },
): Promise<number> {
  return (await przetworz(g, ids, k)).zapisane
}

/** Zapis etykiet naprawdę działa: przełącznik, wyłączony tryb próbny i zgoda Google. */
const zapisujeEtykiety = (p: Przelaczniki, stan: StanSkrzynki | null) => trybDzialania(p, 'etykieta') === 'wykonaj' && stan?.zmiany === true

/** `raport` - policz, co zmieniłoby się w Gmailu po włączeniu etykiet, i niczego nie zapisuj. */
async function przetworz(
  g: Gmail,
  ids: string[],
  k: { teraz: number; import: boolean; przeliczenie?: boolean; raport?: boolean },
): Promise<{ zapisane: number; raport: PozycjaUzgodnienia[] }> {
  const unikalne = [...new Set(ids)]
  if (!unikalne.length) return { zapisane: 0, raport: [] }
  const [surowe, poprzednie, pomin, ustawienia, etykiety, stanSkrzynki] = await Promise.all([
    poKilka(unikalne, (id) =>
      g.watek(id).catch((e) => {
        // Wątek usunięty między powiadomieniem a pobraniem - nie ma czego zapisać.
        if (e instanceof BladSkrzynki && e.rodzaj === 'brak-watku') return null
        throw e
      }),
    ),
    czytajSprawy(unikalne),
    pomijane(),
    czytajUstawienia().catch(() => null),
    nazwyEtykiet(g),
    czytajStan().catch(() => null),
  ])
  const my = nasz()
  const listy = ustawienia?.klasyfikacja ?? DOMYSLNA_KLASYFIKACJA
  const zespol = ustawienia?.zespol ?? []
  const prz = ustawienia?.przelaczniki ?? DOMYSLNE_PRZELACZNIKI
  const prefiksy = listy.prefiksyFormularza
  // Import i przeliczenie obejmują setki wątków - etykiet nie ruszają, od tego jest uzgodnienie z raportem.
  const zEtykietami = !k.import && !k.przeliczenie
  const zapis = k.raport === true || (zEtykietami && zapisujeEtykiety(prz, stanSkrzynki))
  const watki = surowe.flatMap((s) => {
    const w = s ? odczytajWatek(s) : null
    // Nasza autozwrotka nie jest odpowiedzią człowieka: bez niej sprawa dalej czeka, a termin biegnie od wiadomości nadawcy.
    if (w) w.wiadomosci = w.wiadomosci.filter((m) => !m.automat || m.od?.email !== my || czyFormularz(m, prefiksy, my))
    return w?.wiadomosci.length && !czyPorannyMail(w, my) ? [w] : []
  })

  const sprawaZWatku = (w: WatekZGmaila, zBazy: Sprawa | null): Sprawa => {
    // Najpierw to, co człowiek zmienił etykietą w Gmailu, potem automat na nowych wiadomościach.
    const odczyt = zapis && etykiety ? odczytajEtykiety(w, etykiety, listy.etykiety) : null
    const reka = zBazy && odczyt ? decyzjaCzlowieka(zBazy, odczyt) : null
    const poRece = (s: Status): StanSprawy => ({ status: s, oczekujeOd: s === 'do-odpowiedzi' ? k.teraz : null, nowa: zBazy?.nowa ?? false })
    const pop: Sprawa | null = zBazy && {
      ...zBazy,
      ...(reka?.status ? { ...poRece(reka.status), przekazanie: null } : {}),
      ...(reka?.kategoria ? { kategoria: reka.kategoria, kategoriaReczna: true, regula: 'etykieta w Gmailu' } : {}),
    }
    const ws = w.wiadomosci
    const ostatnia = ws[ws.length - 1]
    const druga = drugaStrona(w, my, prefiksy)
    const pomijana = !!druga && (pomin.adresy.includes(druga.email) || pomin.domeny.includes(domena(druga.email)))
    const kontekst = { nasz: my, pomijana, teraz: k.teraz, import: k.import, prefiksyFormularza: prefiksy }
    const kier = kierunki(ws, my, prefiksy)

    // Przekazanie przez DW (spec §7.4): od pierwszej nowej wiadomości; przy przeliczeniu z całej historii.
    const nowaOd = pop && !k.przeliczenie ? ws.findIndex((m) => m.kiedy > pop.ostatnia.kiedy) : 0
    const popPrzekazania: StanPrzekazania = pop
      ? { przypisana: pop.przypisana, przypisanaZrodlo: pop.przypisanaZrodlo, przekazanie: k.przeliczenie ? null : pop.przekazanie }
      : { przypisana: null, przypisanaZrodlo: null, przekazanie: null }
    // Nieczytelne ustawienia: Zespół nieznany - przekazania i przypisania zostają jak były, zamiast zniknąć jak przy pustym Zespole.
    const p = ustawienia
      ? ocenPrzekazanie(ws, kier, popPrzekazania, zespol, my, nowaOd < 0 ? ws.length : nowaOd)
      : { przypisana: pop?.przypisana ?? null, przypisanaZrodlo: pop?.przypisanaZrodlo ?? null, przekazanie: pop?.przekazanie ?? null, zakonczone: false }

    let stan: StanSprawy
    if (k.przeliczenie && pop) {
      // Wiadomości, których synchronizacja jeszcze nie widziała, przechodzą przez zwykły automat - inaczej przeliczenie by je połknęło.
      const maNowe = ws.some((m) => m.kiedy > pop.ostatnia.kiedy)
      stan = maNowe
        ? ocenSprawe({ status: pop.status, oczekujeOd: pop.oczekujeOd, nowa: pop.nowa, ostatniaKiedy: pop.ostatnia.kiedy }, w, kontekst)
        : { status: pop.status, oczekujeOd: pop.oczekujeOd, nowa: pop.nowa }
      const nieodpisanyFormularz = czyFormularz(ws[0], prefiksy, my) && !kier.slice(1).includes('my')
      if (p.przekazanie && (stan.status === 'do-odpowiedzi' || stan.status === 'czeka-na-nich')) {
        stan = { status: 'w-toku', oczekujeOd: null, nowa: stan.nowa }
      } else if (stan.status === 'czeka-na-nich' && nieodpisanyFormularz) {
        stan = { status: 'do-odpowiedzi', oczekujeOd: ws[0].kiedy, nowa: stan.nowa }
      }
    } else {
      const ocena = ocenSprawe(
        pop ? { status: pop.status, oczekujeOd: pop.oczekujeOd, nowa: pop.nowa, ostatniaKiedy: pop.ostatnia.kiedy } : null,
        w,
        kontekst,
      )
      // Po przekazaniu wątek jest rozmową - masowy początek (np. firma z newslettera) nie odsyła go do przejrzenia.
      stan = stanZPrzekazaniem(ocena, p, () => ocenSprawe(null, w, { ...kontekst, import: false, bezPrzegladu: true }))
    }

    if (reka?.status && reka.poOstatniej) {
      stan = poRece(reka.status)
      p.przekazanie = null
    }

    // Kategoria (spec §8.2): ręczna wygrywa; ustalona zostaje; `nieokreslona` liczona od nowa.
    const liczKategorie = !pop || k.przeliczenie || (!pop.kategoriaReczna && pop.kategoria === 'nieokreslona')
    const klas = liczKategorie && !pop?.kategoriaReczna ? klasyfikuj(w, { nasz: my, listy }) : null
    let kategoria = klas?.kategoria ?? pop!.kategoria
    let recznie = pop?.kategoriaReczna ?? false
    if (!pop && odczyt) {
      // Wątek nowy dla nas, ale opisany już przez człowieka w Gmailu.
      const d = decyzjaCzlowieka({ status: stan.status, kategoria, kategoriaReczna: false, gmail: null }, odczyt)
      if (d.status) stan = poRece(d.status)
      if (d.kategoria) {
        kategoria = d.kategoria
        recznie = true
      }
    }
    // Automaty i newslettery nie wchodzą do kolejki, także gdy etykiety w Gmailu są wyłączone; decyzji z panelu nie poprawiamy.
    const doOceny = !pop || (pop.status === 'do-przejrzenia' && !pop.gmail)
    if (doOceny && !reka?.status && (stan.status === 'do-przejrzenia' || stan.status === 'do-odpowiedzi') && doPominieciaZReguly(kategoria, druga?.email ?? null)) {
      stan = { status: 'pominieta', oczekujeOd: null, nowa: false }
    }
    return {
      id: w.id,
      temat: ws[0].temat || '(bez tematu)',
      ...stan,
      kontakt: druga?.email ?? null,
      organizacja: druga ? (organizacjaZEmaila(druga.email)?.domena ?? null) : null,
      ostatnia: { kiedy: ostatnia.kiedy, kierunek: kier[kier.length - 1], fragment: ostatnia.fragment.slice(0, 200) },
      wiadomosci: ws.length,
      przypisana: p.przypisana,
      kategoriaGmail: ws.flatMap((m) => m.etykiety).find((e) => e.startsWith('CATEGORY_')) ?? null,
      zmieniono: k.teraz,
      kategoria,
      regula: recznie && !pop ? 'etykieta w Gmailu' : (klas?.regula ?? pop?.regula ?? null),
      kategoriaReczna: recznie,
      gmail: pop?.gmail ?? null,
      numer: pop?.numer ?? null,
      ...czasySprawy(ws, kier),
      priorytet: klas ? klas.priorytet : (pop?.priorytet ?? null),
      przypisanaZrodlo: p.przypisanaZrodlo,
      przekazanie: p.przekazanie,
      formularzBezAdresu: klas ? klas.formularzBezAdresu : (pop?.formularzBezAdresu ?? false),
      kategorieWGmailu: etykiety ? kategorieZEtykiet(ws.flatMap((m) => m.etykiety), etykiety, listy.etykiety) : (pop?.kategorieWGmailu ?? []),
    }
  }

  // Import i synchronizacja mogą przetwarzać ten sam wątek naraz. Tuż przed
  // zapisem sprawdzamy, czy ktoś nie zapisał go w międzyczasie: świeższego
  // stanu nie nadpisujemy, a od starszego liczymy status jeszcze raz.
  const swieze = await czytajSprawy(watki.map((w) => w.id))
  const sprawy: Sprawa[] = []
  const kontakty: Kontakt[] = []
  const organizacje: Organizacja[] = []
  const doEtykiet: DoWykonania[] = []
  const nowe: { sprawa: Sprawa; watek: WatekZGmaila }[] = []
  for (const w of watki) {
    const pop = poprzednie.get(w.id) ?? null
    const teraz = swieze.get(w.id) ?? null
    const ostatniaKiedy = w.wiadomosci[w.wiadomosci.length - 1].kiedy
    const zmienionaWTrakcie = teraz !== null && teraz.zmieniono !== pop?.zmieniono
    if (zmienionaWTrakcie && teraz.ostatnia.kiedy >= ostatniaKiedy) continue
    const przed = zmienionaWTrakcie ? teraz : pop
    const s = sprawaZWatku(w, przed)
    sprawy.push(s)
    if (!przed) nowe.push({ sprawa: s, watek: w })
    if (etykiety && zEtykietami) {
      const odczyt = odczytajEtykiety(w, etykiety, listy.etykiety)
      const plan = planEtykiet(s, odczyt, listy.etykiety, { nowaWiadomosc: !przed || ostatniaKiedy > przed.ostatnia.kiedy })
      // Próbnie zapisujemy tylko to, co wynika z tej zmiany - inaczej każda wiadomość powtarzałaby ten sam wpis.
      const zmiana = !przed || !takSamoWGmailu(przed.status, s.status) || przed.kategoria !== s.kategoria
      if (zapis && czyPusty(plan)) s.gmail = stanPoPlanie(s, odczyt, plan, listy.etykiety)
      else if (zapis || zmiana) doEtykiet.push({ sprawa: s, odczyt, plan, powod: s.regula ? `${s.status}, reguła ${s.regula}` : s.status })
    }
    const druga = drugaStrona(w, my, prefiksy)
    if (druga) kontakty.push(kontaktZAdresu(druga))
    const org = druga ? organizacjaZEmaila(druga.email) : null
    if (org) organizacje.push(org)
  }
  if (k.raport) {
    return {
      zapisane: 0,
      raport: doEtykiet.filter((x) => !czyPusty(x.plan)).map((x) => ({ id: x.sprawa.id, temat: x.sprawa.temat, status: x.sprawa.status, zmiany: opisPlanu(x.plan) })),
    }
  }
  if (zEtykietami) await ponumeruj(nowe.map((x) => x.sprawa), (ustawienia?.zwrotka ?? DOMYSLNA_ZWROTKA).prefiksNumeru, k.teraz)
  await zapiszWynik({ sprawy, kontakty, organizacje })
  if (etykiety && doEtykiet.length) {
    await wykonajPlany(g, doEtykiet, {
      tryb: trybDzialania(prz, 'etykieta'), zgoda: stanSkrzynki?.zmiany === true, nazwy: etykiety, etykiety: listy.etykiety, teraz: k.teraz,
    })
  }
  if (zEtykietami && ustawienia && nowe.length) await wyslijZwrotki(g, nowe, ustawienia, { nasz: my, teraz: k.teraz })
  return { zapisane: sprawy.length, raport: [] }
}

async function zmienioneWatki(g: Gmail, od: string, zEtykietami: boolean): Promise<{ ids: string[]; nowyHistoryId: string }> {
  try {
    const ids: string[] = []
    let strona: string | null = null
    let nowy = od
    do {
      const h: Awaited<ReturnType<Gmail['historia']>> = zEtykietami ? await g.historia(od, strona, true) : await g.historia(od, strona)
      for (const wpis of h.history ?? []) {
        for (const m of wpis.messagesAdded ?? []) ids.push(m.message.threadId)
        // Tylko etykiety użytkownika (`Label_12`) - przeczytanie czy gwiazdka nic o sprawie nie mówią.
        for (const m of [...(wpis.labelsAdded ?? []), ...(wpis.labelsRemoved ?? [])]) {
          if (m.labelIds?.some((e) => e.startsWith('Label_'))) ids.push(m.message.threadId)
        }
      }
      nowy = h.historyId
      strona = h.nextPageToken ?? null
    } while (strona)
    return { ids, nowyHistoryId: nowy }
  } catch (e) {
    if (!(e instanceof BladSkrzynki) || e.rodzaj !== 'historia-za-stara') throw e
    // Długa przerwa: Gmail nie pamięta już naszego punktu - przeglądamy 30 dni.
    const { historyId } = await g.profil()
    const ids: string[] = []
    let strona: string | null = null
    do {
      const l = await g.listaWatkow('newer_than:30d', strona)
      ids.push(...(l.threads ?? []).map((t) => t.id))
      strona = l.nextPageToken ?? null
    } while (strona && ids.length < MAKS_PRZEGLADU)
    return { ids, nowyHistoryId: historyId }
  }
}

/** Jedyna droga zmian w bazie poza importem. Woła ją push, cron, wejście do panelu i „Dociągnij”. */
export async function synchronizuj(teraz = Date.now()): Promise<WynikSynchronizacji> {
  const prz = await przelaczniki()
  if (!prz.synchronizacja) {
    // Inaczej w logach Vercela nie widać, czemu push przychodzi, a sprawy stoją.
    console.log('[skrzynka] synchronizacja wyłączona w Ustawieniach - pomijam')
    return { stan: 'wylaczona' }
  }
  const stan = await czytajStan()
  if (!stan?.polaczona || !stan.historyId) return { stan: 'niepolaczona' }
  if (!(await wezDzierzawe(teraz))) return { stan: 'zajete' }
  const g = gmailZeStanu(stan)
  let historyId = stan.historyId
  let watki = 0
  try {
    for (let runda = 0; runda < RUNDY; runda++) {
      const { ids, nowyHistoryId } = await zmienioneWatki(g, historyId, zapisujeEtykiety(prz, stan))
      watki += await przetworzWatki(g, ids, { teraz, import: false })
      historyId = nowyHistoryId
      await zapiszStan({ historyId, ostatniaSynchronizacja: Date.now() })
      if (!(await zwolnijDzierzawe(Date.now()))) return { stan: 'zrobione', watki }
    }
    // Po ostatniej rundzie dzierżawa była przedłużona - zwalniamy ją; kolejne powiadomienie zacznie od nowa.
    await zapiszStan({ dzierzawaDo: 0 })
    return { stan: 'zrobione', watki }
  } catch (e) {
    await zapiszStan({ dzierzawaDo: 0 })
    if (e instanceof BladSkrzynki && e.rodzaj === 'rozlaczona') {
      await zapiszStan({ polaczona: false })
      return { stan: 'rozlaczona' }
    }
    throw e
  }
}

/** Jedna strona importu (100 wątków). Prowadzi ją przeglądarka - żadne wywołanie nie trwa długo. */
export async function importujStrone(
  strona: string | null,
  teraz = Date.now(),
): Promise<{ nastepnaStrona: string | null; zrobione: number; razem: number }> {
  if (!(await przelaczniki()).synchronizacja) throw new BladSkrzynki('wylaczona', 'Synchronizacja wyłączona w Ustawieniach')
  const stan = await czytajStan()
  if (!stan?.polaczona) throw new BladSkrzynki('rozlaczona', 'Skrzynka nie jest połączona')
  return zRozlaczeniem(async () => {
    const g = gmailZeStanu(stan)
    const l = await g.listaWatkow(ZAPYTANIE_IMPORTU, strona)
    const ile = await przetworzWatki(g, (l.threads ?? []).map((t) => t.id), { teraz, import: true })
    const zrobione = (strona ? stan.import.zrobione : 0) + ile
    const razem = Math.max(zrobione, strona ? stan.import.razem : (l.resultSizeEstimate ?? zrobione))
    const nastepnaStrona = l.nextPageToken ?? null
    await zapiszStan({ import: { trwa: nastepnaStrona !== null, zrobione, razem, strona: nastepnaStrona } })
    return { nastepnaStrona, zrobione, razem }
  })
}

/**
 * Po zgodzie Google: tylko konto właściciela, token zaszyfrowany, obserwacja
 * włączona. Ponowne połączenie zachowuje punkt historii i stan importu -
 * synchronizacja dociągnie zmiany z czasu rozłączenia.
 */
export async function polaczSkrzynke(kod: string): Promise<'ok' | 'inne-konto' | 'brak-wysylki'> {
  const { refreshToken, dostep, zakresy } = await wymienKod(kod)
  const g = utworzGmail(refreshToken, dostep)
  const profil = await g.profil()
  if (profil.emailAddress.toLowerCase() !== nasz()) return 'inne-konto'
  // Bez wysyłki panel nie odpowie na żadną sprawę - lepiej od razu poprosić o pełną zgodę.
  if (!zakresy.includes(ZAKRES_WYSYLKI)) return 'brak-wysylki'
  const zmiany = zakresy.includes(ZAKRES_ZMIAN)
  const w = await g.obserwuj(temat(), zapisujeEtykiety(await przelaczniki(), { zmiany } as StanSkrzynki))
  const poprzedni = await czytajStan()
  await zapiszStan({
    email: profil.emailAddress,
    token: zaszyfruj(refreshToken),
    polaczona: true,
    // Nowa zgoda samej skrzynki daje token bez kalendarza - flaga musi to powiedzieć.
    kalendarz: zakresy.includes(ZAKRES_KALENDARZA),
    dysk: zakresy.includes(ZAKRES_DYSKU),
    zmiany,
    historyId: poprzedni?.historyId ?? w.historyId,
    watchWygasa: Number(w.expiration),
    dzierzawaDo: 0,
    doPowtorki: false,
    import: poprzedni ? poprzedni.import : { trwa: true, zrobione: 0, razem: 0, strona: null },
  })
  return 'ok'
}

/**
 * Jednorazowo po wdrożeniu Skrzynki 4 (wersja danych 4): wszystkie sprawy
 * dostają kategorię, przekazanie i przypisanie z DW. Statusy zostają - mogły
 * być ustawione ręcznie (wyjątki w `przetworzWatki`).
 */
export async function przeliczZgloszenia(
  teraz = Date.now(),
  o: { partia: number; budzetMs: number } = { partia: PARTIA_PRZELICZENIA, budzetMs: BUDZET_PRZELICZENIA_MS },
): Promise<number> {
  // Wyłączona synchronizacja = nic nie czyta Gmaila (spec §7.1); przeliczenie poczeka na jej włączenie.
  if (!(await przelaczniki()).synchronizacja) {
    console.log('[skrzynka] synchronizacja wyłączona w Ustawieniach - przeliczenie czeka')
    return 0
  }
  const g = await klientGmaila()
  // Ta sama dzierżawa co synchronizacja: wejście do /skrzynka rusza oba naraz, a dwie karty - dwa przeliczenia.
  // Zajęta - przeliczenie ruszy przy kolejnym wejściu; pominięta synchronizacja dociągnie zmiany z historii Gmaila.
  if (!(await wezDzierzawe(Date.now()))) return 0
  try {
    const stan = await czytajStan()
    // Setki wątków nie mieszczą się w jednym wywołaniu funkcji (60 s): partie po kolei, postęp po każdej,
    // kolejne wejście do /skrzynka rusza od zapamiętanego miejsca.
    const od = stan?.przeliczenieOd ?? ''
    const ids = (await wszystkieSprawy()).map((s) => s.id).filter((id) => id > od).sort()
    const start = Date.now()
    let n = 0
    for (let i = 0; i < ids.length; i += o.partia) {
      const partia = ids.slice(i, i + o.partia)
      n += await zRozlaczeniem(() => przetworzWatki(g, partia, { teraz, import: false, przeliczenie: true }))
      if (i + o.partia >= ids.length) break
      await zapiszStan({ przeliczenieOd: partia[partia.length - 1] })
      if (Date.now() - start >= o.budzetMs) return n
    }
    await zapiszStan({ wersjaDanych: WERSJA_DANYCH, przeliczenieOd: null })
    return n
  } finally {
    await zapiszStan({ dzierzawaDo: 0 })
  }
}

/** Partia przeliczenia i budżet czasu jednego wywołania - z zapasem do limitu 60 s funkcji Vercela. */
const PARTIA_PRZELICZENIA = 40
const BUDZET_PRZELICZENIA_MS = 35_000

const DOCIAGNIJ_PO_MS = 10 * 60_000
/** Dwie, trzy partie: więcej na minutę Gmail nie przyjmuje. */
const BUDZET_W_TLE_MS = 8_000

/**
 * Wołane co kwadrans przez strażnika. Powiadomienia z Gmaila potrafią
 * zamilknąć bez śladu, a wtedy nowe maile czekałyby do porannego crona.
 * Przy okazji kończy przeliczenie, które inaczej rusza tylko po wejściu do panelu.
 */
export async function dopilnujSkrzynki(teraz = Date.now()): Promise<void> {
  const stan = await czytajStan()
  if (!stan?.polaczona || stan.import.trwa) return
  if ((stan.ostatniaSynchronizacja ?? 0) < teraz - DOCIAGNIJ_PO_MS) await synchronizuj(teraz)
  if (stan.wersjaDanych < WERSJA_DANYCH) await przeliczZgloszenia(teraz, { partia: PARTIA_PRZELICZENIA, budzetMs: BUDZET_W_TLE_MS })
}

/** Obserwacja Gmaila wygasa po 7 dniach - cron odnawia ją codziennie. */
export async function odnowObserwacje(): Promise<void> {
  const stan = await czytajStan()
  if (!stan?.polaczona) return
  await zRozlaczeniem(async () => {
    const w = await gmailZeStanu(stan).obserwuj(temat(), zapisujeEtykiety(await przelaczniki(), stan))
    await zapiszStan({ watchWygasa: Number(w.expiration) })
  })
}

/** W próbie nie warto czytać setek wątków tylko po to, żeby zapisać je w dzienniku. */
const MAKS_PROBNYCH = 40

/**
 * Sprawy zmienione w panelu: Gmail ma pokazać to samo. Panel jest tu
 * najnowszy, więc etykiet z Gmaila nie bierzemy pod uwagę - tylko je
 * poprawiamy. Zwraca liczbę zmienionych wątków.
 */
export async function pokazWGmailu(ids: string[], powod = 'zmiana w panelu', teraz = Date.now()): Promise<number> {
  const [u, stan] = await Promise.all([czytajUstawienia(), czytajStan()])
  if (!ids.length || !stan?.polaczona || !u.przelaczniki.synchronizacja) return 0
  const tryb = trybDzialania(u.przelaczniki, 'etykieta')
  const g = gmailZeStanu(stan)
  return zRozlaczeniem(async () => {
    const nazwy = await nazwyEtykiet(g)
    if (!nazwy) return 0
    const etykiety = u.klasyfikacja.etykiety
    const sprawy = await czytajSprawy(tryb === 'probnie' ? ids.slice(0, MAKS_PROBNYCH) : ids)
    let n = 0
    const wszystkie = [...sprawy.values()]
    for (let i = 0; i < wszystkie.length; i += ROWNOLEGLE) {
      const lista = await poKilka(wszystkie.slice(i, i + ROWNOLEGLE), async (sprawa): Promise<DoWykonania[]> => {
        const w = await g.watek(sprawa.id).catch((e) => {
          if (e instanceof BladSkrzynki && e.rodzaj === 'brak-watku') return null
          throw e
        })
        const odczytany = w && odczytajWatek(w)
        if (!odczytany?.wiadomosci.length) return []
        const odczyt = odczytajEtykiety(odczytany, nazwy, etykiety)
        return [{ sprawa, odczyt, plan: planEtykiet(sprawa, odczyt, etykiety), powod: `${sprawa.status}, ${powod}` }]
      })
      n += await wykonajPlany(g, lista.flat(), { tryb, zgoda: stan.zmiany === true, nazwy, etykiety, teraz })
    }
    return n
  })
}

/** Z crona: zmiany z panelu, których Gmail wcześniej nie przyjął. */
export async function dogonEtykiety(teraz = Date.now(), ile = 100): Promise<number> {
  const [u, stan] = await Promise.all([czytajUstawienia(), czytajStan()])
  if (!stan?.polaczona || !zapisujeEtykiety(u.przelaczniki, stan)) return 0
  const zalegle = (await wszystkieSprawy()).filter((s) => czyZalega(s, u.klasyfikacja.etykiety)).slice(0, ile)
  return pokazWGmailu(zalegle.map((s) => s.id), 'zaległa zmiana', teraz)
}

/** Wątki w Odebranych i otwarte sprawy - to z nimi panel i Gmail muszą się zgadzać. */
const MAKS_UZGODNIENIA = 300

/** Same identyfikatory - czytanie wątków idzie partiami, bo 300 naraz przekracza minutowy limit Gmaila. */
export async function watkiDoUzgodnienia(): Promise<string[]> {
  const g = await klientGmaila()
  return zRozlaczeniem(async () => {
    const ids = (await wszystkieSprawy()).filter((s) => s.status !== 'zalatwiona' && s.status !== 'pominieta').map((s) => s.id)
    let strona: string | null = null
    do {
      const l = await g.listaWatkow('in:inbox', strona)
      ids.push(...(l.threads ?? []).map((t) => t.id))
      strona = l.nextPageToken ?? null
    } while (strona && ids.length < MAKS_UZGODNIENIA)
    return [...new Set(ids)].slice(0, MAKS_UZGODNIENIA)
  })
}

/**
 * Raport przed włączeniem etykiet (projekt §9, E3): co D.E.C.K. zmieniłby
 * w Gmailu, wątek po wątku. Tylko odczyt.
 */
export async function raportUzgodnienia(ids: string[], teraz = Date.now()): Promise<PozycjaUzgodnienia[]> {
  const g = await klientGmaila()
  return zRozlaczeniem(async () => (await przetworz(g, ids, { teraz, import: false, raport: true })).raport)
}

/** Zastosowanie zaakceptowanych pozycji raportu. Bez włączonego zapisu etykiet nic nie robi. */
export async function uzgodnij(ids: string[], teraz = Date.now()): Promise<number> {
  const [prz, stan] = await Promise.all([przelaczniki(), czytajStan()])
  if (!stan?.polaczona) throw new BladSkrzynki('rozlaczona', 'Skrzynka nie jest połączona')
  if (!zapisujeEtykiety(prz, stan)) throw new BladSkrzynki('wylaczona', 'Zapis etykiet jest wyłączony')
  return zRozlaczeniem(() => przetworzWatki(gmailZeStanu(stan), ids, { teraz, import: false }))
}

/** Przerwy przy zgodzie: limit Gmaila liczy się na minutę, a powrót z Google ma na wszystko 60 s. */
const PRZERWY_ZGODY_MS = [12_000, 18_000]

/** Kod zgody jest jednorazowy, więc przy limicie czekamy, zamiast kazać przechodzić ekran Google od nowa. */
async function profilZCierpliwoscia(g: Gmail) {
  for (const przerwa of PRZERWY_ZGODY_MS) {
    try {
      return await g.profil()
    } catch (e) {
      if (!(e instanceof BladSkrzynki && e.rodzaj === 'limit')) throw e
      await new Promise((r) => setTimeout(r, przerwa))
    }
  }
  return g.profil()
}

/**
 * Powrót ze zgody na zmiany w Gmailu - lustro `polaczDysk`: nowy token
 * i flagi zakresów, reszta stanu bez zmian.
 */
export async function polaczZmiany(kod: string): Promise<'ok' | 'niepolaczona' | 'inne-konto' | 'brak-zmian' | 'niepelna-zgoda'> {
  const stan = await czytajStan()
  if (!stan?.polaczona) return 'niepolaczona'
  const { refreshToken, dostep, zakresy } = await wymienKod(kod)
  if (!zakresy.includes(ZAKRES_ZMIAN)) return 'brak-zmian'
  if (!ZAKRESY_GMAILA.every((z) => zakresy.includes(z))) return 'niepelna-zgoda'
  const profil = await profilZCierpliwoscia(utworzGmail(refreshToken, dostep))
  if (profil.emailAddress.toLowerCase() !== nasz()) return 'inne-konto'
  await zapiszStan({
    token: zaszyfruj(refreshToken), zmiany: true, kalendarz: zakresy.includes(ZAKRES_KALENDARZA), dysk: zakresy.includes(ZAKRES_DYSKU),
  })
  return 'ok'
}

/** Treść wątku dla Gemini. Archiwum kadrowe zarządu 2022-23 nigdy nie trafia do modelu - także gdy nie da się sprawdzić etykiet. */
export async function czytajWatekDlaModelu(id: string): Promise<WatekPelnyApi> {
  return zRozlaczeniem(async () => {
    const g = await klientGmaila()
    const [w, nazwy] = await Promise.all([g.watekPelny(id), nazwyEtykiet(g)])
    if (!nazwy) throw new BladSkrzynki('inny', 'Nie udało się sprawdzić etykiet wątku')
    if (czyChroniony((w.messages ?? []).flatMap((m) => m.labelIds ?? []), nazwy)) throw new BladSkrzynki('chroniony', `Wątek ${id} w archiwum zarządu`)
    return w
  })
}

export { NADAWCA }

/**
 * Odpowiedź w wątku z kontakt@: adresat i nagłówki z wątku, stopka z
 * ustawień. Po wysyłce sprawa od razu przechodzi przez automat statusów -
 * bez czekania na push. `null` - nie ma takiej sprawy.
 */
export async function wyslijOdpowiedz(id: string, tekst: string, pliki: PlikWysylki[], teraz = Date.now()): Promise<Sprawa | null> {
  const sprawa = await czytajSprawe(id)
  if (!sprawa) return null
  const g = await klientGmaila()
  return zRozlaczeniem(async () => {
    const odp = przygotujOdpowiedz(await g.watekDoOdpowiedzi(id), nasz())
    if (!odp) throw new BladSkrzynki('brak-adresata', `Wątek ${id} bez adresata`)
    const { stopka, stopkaHtml } = await czytajUstawienia()
    await g.wyslij(zbudujMail({ od: nasz(), nazwaOd: NADAWCA, ...odp, tekst, stopka, stopkaHtml, pliki }), id)
    // Mail już poszedł - błąd odtąd nie może wyglądać jak nieudana wysyłka, bo
    // ponowne „Wyślij” byłoby drugim mailem. Status poprawi push albo synchronizacja.
    try {
      await przetworzWatki(g, [id], { teraz, import: false })
      return (await czytajSprawe(id)) ?? sprawa
    } catch (e) {
      console.error('[skrzynka] status po wysyłce, wątek', id, e)
      return sprawa
    }
  })
}

/** Nowy mail z kontakt@ poza wątkami spraw - poranna lista „Na dziś”. */
export async function wyslijMailSystemowy(m: { do: string; temat: string; tekst: string; html: string }): Promise<void> {
  const g = await klientGmaila()
  await zRozlaczeniem(() =>
    g.wyslij(zbudujMail({ od: nasz(), nazwaOd: 'D.E.C.K.', stopka: '', inReplyTo: null, references: null, pliki: [], ...m }), null),
  )
}

/**
 * „Rozłącz”: zatrzymanie obserwacji i odwołanie tokenu w Google - starannie,
 * ale bez blokowania: gdy Google nie odpowie, i tak rozłączamy po naszej
 * stronie (obserwacja wygaśnie sama po 7 dniach). Potem stan bez tokenu albo
 * usunięcie spraw, kontaktów i organizacji.
 */
export async function rozlaczSkrzynke(usunDane: boolean): Promise<void> {
  const stan = await czytajStan()
  if (stan) {
    try {
      const token = odszyfruj(stan.token)
      await utworzGmail(token).zatrzymaj().catch((e) => console.error('[skrzynka] stop:', e))
      await odwolajToken(token).catch((e) => console.error('[skrzynka] odwołanie:', e))
    } catch (e) {
      console.error('[skrzynka] rozłączenie:', e)
    }
  }
  if (usunDane) await usunDaneSkrzynki()
  else await rozlaczStan()
}
