import { PUSTE_POLA_SPRAWY } from './domyslne'
import { BladSkrzynki, ZAKRES_DYSKU, ZAKRES_KALENDARZA, ZAKRES_WYSYLKI, gmail as utworzGmail, odwolajToken, wymienKod, type Gmail } from './google'
import { odszyfruj, zaszyfruj } from './szyfr'
import {
  czytajSprawe, czytajSprawy, czytajStan, czytajUstawienia, listaSpraw, pomijane, rozlaczStan, usunDaneSkrzynki, wezDzierzawe, zapiszStan, zapiszWynik,
  zwolnijDzierzawe, type StanSkrzynki,
} from './dane'
import { przygotujOdpowiedz, zbudujMail, type PlikWysylki } from './mime'
import { odczytajWatek } from './naglowki'
import { domena, drugaStrona, kontaktZAdresu, organizacjaZEmaila } from './kontakty'
import { kierunek, ocenSprawe } from './statusy'
import { DOMYSLNE_PRZELACZNIKI } from './domyslne'
import { WERSJA_DANYCH, type Przelaczniki, type Kontakt, type Organizacja, type Sprawa, type WatekZGmaila, type WynikSynchronizacji } from './typy'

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

/** Pobiera wątki, przepuszcza przez automat statusów i zapisuje. Zwraca liczbę zapisanych spraw. */
export async function przetworzWatki(
  g: Gmail,
  ids: string[],
  k: { teraz: number; import: boolean; /** Status liczony od nowa z całego wątku, nie tylko z nowych wiadomości. */ odNowa?: boolean },
): Promise<number> {
  const unikalne = [...new Set(ids)]
  if (!unikalne.length) return 0
  const [surowe, poprzednie, pomin] = await Promise.all([
    poKilka(unikalne, (id) =>
      g.watek(id).catch((e) => {
        // Wątek usunięty między powiadomieniem a pobraniem - nie ma czego zapisać.
        if (e instanceof BladSkrzynki && e.rodzaj === 'brak-watku') return null
        throw e
      }),
    ),
    czytajSprawy(unikalne),
    pomijane(),
  ])
  const my = nasz()
  const watki = surowe.flatMap((s) => {
    const w = s ? odczytajWatek(s) : null
    return w?.wiadomosci.length ? [w] : []
  })

  const sprawaZWatku = (w: WatekZGmaila, pop: Sprawa | null): Sprawa => {
    const ostatnia = w.wiadomosci[w.wiadomosci.length - 1]
    const druga = drugaStrona(w, my)
    const pomijana = !!druga && (pomin.adresy.includes(druga.email) || pomin.domeny.includes(domena(druga.email)))
    const ocena = ocenSprawe(
      pop && !k.odNowa ? { status: pop.status, oczekujeOd: pop.oczekujeOd, nowa: pop.nowa, ostatniaKiedy: pop.ostatnia.kiedy } : null,
      w,
      { nasz: my, pomijana, teraz: k.teraz, import: k.import },
    )
    // Przeliczenie nie zapala znacznika „nowa” na sprawie, którą ktoś już obejrzał.
    const stan = k.odNowa && pop ? { ...ocena, nowa: ocena.nowa && pop.nowa } : ocena
    return {
      // Pola Skrzynki 4 przechodzą bez zmian, dopóki klasyfikacja i przekazanie nie wejdą do synchronizacji.
      ...PUSTE_POLA_SPRAWY,
      ...(pop ?? {}),
      id: w.id,
      temat: w.wiadomosci[0].temat || '(bez tematu)',
      ...stan,
      kontakt: druga?.email ?? null,
      organizacja: druga ? (organizacjaZEmaila(druga.email)?.domena ?? null) : null,
      ostatnia: { kiedy: ostatnia.kiedy, kierunek: kierunek(ostatnia, my, w.wiadomosci), fragment: ostatnia.fragment.slice(0, 200) },
      wiadomosci: w.wiadomosci.length,
      przypisana: pop?.przypisana ?? null,
      kategoriaGmail: w.wiadomosci.flatMap((m) => m.etykiety).find((e) => e.startsWith('CATEGORY_')) ?? null,
      zmieniono: k.teraz,
    }
  }

  // Import i synchronizacja mogą przetwarzać ten sam wątek naraz. Tuż przed
  // zapisem sprawdzamy, czy ktoś nie zapisał go w międzyczasie: świeższego
  // stanu nie nadpisujemy, a od starszego liczymy status jeszcze raz.
  const swieze = await czytajSprawy(watki.map((w) => w.id))
  const sprawy: Sprawa[] = []
  const kontakty: Kontakt[] = []
  const organizacje: Organizacja[] = []
  for (const w of watki) {
    const pop = poprzednie.get(w.id) ?? null
    const teraz = swieze.get(w.id) ?? null
    const ostatniaKiedy = w.wiadomosci[w.wiadomosci.length - 1].kiedy
    const zmienionaWTrakcie = teraz !== null && teraz.zmieniono !== pop?.zmieniono
    if (zmienionaWTrakcie && teraz.ostatnia.kiedy >= ostatniaKiedy) continue
    sprawy.push(sprawaZWatku(w, zmienionaWTrakcie ? teraz : pop))
    const druga = drugaStrona(w, my)
    if (druga) kontakty.push(kontaktZAdresu(druga))
    const org = druga ? organizacjaZEmaila(druga.email) : null
    if (org) organizacje.push(org)
  }
  await zapiszWynik({ sprawy, kontakty, organizacje })
  return sprawy.length
}

async function zmienioneWatki(g: Gmail, od: string): Promise<{ ids: string[]; nowyHistoryId: string }> {
  try {
    const ids: string[] = []
    let strona: string | null = null
    let nowy = od
    do {
      const h = await g.historia(od, strona)
      for (const wpis of h.history ?? []) for (const m of wpis.messagesAdded ?? []) ids.push(m.message.threadId)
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
  if (!(await przelaczniki()).synchronizacja) return { stan: 'wylaczona' }
  const stan = await czytajStan()
  if (!stan?.polaczona || !stan.historyId) return { stan: 'niepolaczona' }
  if (!(await wezDzierzawe(teraz))) return { stan: 'zajete' }
  const g = gmailZeStanu(stan)
  let historyId = stan.historyId
  let watki = 0
  try {
    for (let runda = 0; runda < RUNDY; runda++) {
      const { ids, nowyHistoryId } = await zmienioneWatki(g, historyId)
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
  const w = await g.obserwuj(temat())
  const poprzedni = await czytajStan()
  await zapiszStan({
    email: profil.emailAddress,
    token: zaszyfruj(refreshToken),
    polaczona: true,
    // Nowa zgoda samej skrzynki daje token bez kalendarza - flaga musi to powiedzieć.
    kalendarz: zakresy.includes(ZAKRES_KALENDARZA),
    dysk: zakresy.includes(ZAKRES_DYSKU),
    historyId: poprzedni?.historyId ?? w.historyId,
    watchWygasa: Number(w.expiration),
    dzierzawaDo: 0,
    doPowtorki: false,
    import: poprzedni ? poprzedni.import : { trwa: true, zrobione: 0, razem: 0, strona: null },
  })
  return 'ok'
}

/**
 * Jednorazowo po zmianie zasad statusów (odpowiedzi zespołu z innych adresów
 * samorządu, nadawcy-automaty): sprawy „Do odpowiedzi” liczone od nowa z całych
 * wątków. Inne zakładki zostają - mogły być ustawione ręcznie.
 */
export async function przeliczDoOdpowiedzi(teraz = Date.now()): Promise<number> {
  const g = await klientGmaila()
  const { sprawy } = await listaSpraw('do-odpowiedzi', null)
  const n = await zRozlaczeniem(() => przetworzWatki(g, sprawy.map((s) => s.id), { teraz, import: false, odNowa: true }))
  await zapiszStan({ wersjaDanych: WERSJA_DANYCH })
  return n
}

/** Obserwacja Gmaila wygasa po 7 dniach - cron odnawia ją codziennie. */
export async function odnowObserwacje(): Promise<void> {
  const stan = await czytajStan()
  if (!stan?.polaczona) return
  await zRozlaczeniem(async () => {
    const w = await gmailZeStanu(stan).obserwuj(temat())
    await zapiszStan({ watchWygasa: Number(w.expiration) })
  })
}

/** Nadawca odpowiedzi z D.E.C.K. (spec §7). */
export const NADAWCA = 'Samorząd Studentów UEW'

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
