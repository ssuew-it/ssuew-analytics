import { nadajNumery, zapiszDzialania, zapiszGmail, zapiszStan, zarezerwujZwrotke } from './dane'
import { trybDzialania } from './dzialania'
import { czyPusty, opisPlanu, stanPoPlanie, type OdczytEtykiet, type PlanEtykiet } from './etykiety'
import { BladSkrzynki, type Gmail } from './google'
import { przygotujOdpowiedz, zbudujMail } from './mime'
import { KATEGORIE_SPRAW, type Dzialanie, type Sprawa, type StanWGmailu, type TrescZwrotki, type UstawieniaSkrzynki, type WatekZGmaila } from './typy'
import { czyGotowa, ocenZwrotke, trescZwrotki } from './zwrotka'
import { dzisWarszawa } from '@/lib/czas'

/** Nadawca odpowiedzi z D.E.C.K. (spec §7). */
export const NADAWCA = 'Samorząd Studentów UEW'
/** Tyle wątków naraz - zapis etykiet jest w limicie Gmaila droższy niż odczyt. */
const NARAZ = 5

const opisBledu = (e: unknown) =>
  e instanceof BladSkrzynki && e.rodzaj === 'brak-zgody' ? 'brak zgody Google na zmiany w Gmailu' : 'Gmail nie przyjął zmiany'

export interface DoWykonania {
  sprawa: Sprawa
  odczyt: OdczytEtykiet
  plan: PlanEtykiet
  powod: string
}

/**
 * Jedyne miejsce, w którym D.E.C.K. zmienia etykiety w Gmailu. `probnie` -
 * wyłącznie wpis do dziennika. Nieudana zmiana nie zapisuje stanu Gmaila przy
 * sprawie, więc cron spróbuje jeszcze raz.
 */
export async function wykonajPlany(
  g: Gmail,
  lista: DoWykonania[],
  k: { tryb: 'wykonaj' | 'probnie'; zgoda: boolean; nazwy: Map<string, string>; etykiety: UstawieniaSkrzynki['klasyfikacja']['etykiety']; teraz: number },
): Promise<number> {
  const dzialania: Dzialanie[] = []
  const stany: { id: string; gmail: StanWGmailu }[] = []
  const wpis = (x: DoWykonania, wynik: Dzialanie['wynik'], dopisek = '') =>
    dzialania.push({
      kiedy: k.teraz,
      watek: x.sprawa.id,
      rodzaj: x.plan.dodaj.length || x.plan.zdejmij.length ? 'etykieta' : 'archiwum',
      szczegoly: opisPlanu(x.plan),
      powod: x.powod + dopisek,
      wynik,
    })
  const zNazwy = new Map([...k.nazwy].map(([id, nazwa]) => [nazwa, Promise.resolve(id)]))
  const idEtykiety = (nazwa: string) => {
    // Obietnica w mapie: dwa wątki naraz nie założą tej samej etykiety dwa razy.
    const jest = zNazwy.get(nazwa) ?? g.zalozEtykiete(nazwa).then((e) => e.id)
    zNazwy.set(nazwa, jest)
    return jest
  }
  let wykonane = 0

  const jeden = async (x: DoWykonania) => {
    if (czyPusty(x.plan)) return
    if (k.tryb === 'probnie') return void wpis(x, 'probnie')
    if (!k.zgoda) return void wpis(x, 'blad', ' - brak zgody Google na zmiany w Gmailu')
    try {
      const dodaj = await Promise.all(x.plan.dodaj.map(idEtykiety))
      const zdejmij = await Promise.all(x.plan.zdejmij.map(idEtykiety))
      if (x.plan.inbox === 'dodaj') dodaj.push('INBOX')
      if (x.plan.inbox === 'zdejmij') zdejmij.push('INBOX')
      await g.zmienEtykiety(x.sprawa.id, dodaj, zdejmij)
      stany.push({ id: x.sprawa.id, gmail: stanPoPlanie(x.sprawa, x.odczyt, x.plan, k.etykiety) })
      wpis(x, 'wykonano')
      wykonane++
    } catch (e) {
      console.error('[skrzynka] etykiety wątku', x.sprawa.id, e)
      wpis(x, 'blad', ` - ${opisBledu(e)}`)
    }
  }
  for (let i = 0; i < lista.length; i += NARAZ) await Promise.all(lista.slice(i, i + NARAZ).map(jeden))
  if (stany.length) await zapiszGmail(stany)
  if (dzialania.length) await zapiszDzialania(dzialania)
  return wykonane
}

/** Nowe sprawy do obsługi dostają kolejne numery roku. Bez numeru sprawa działa tak samo - błąd licznika nie zatrzymuje poczty. */
export async function ponumeruj(nowe: Sprawa[], prefiks: string, teraz: number): Promise<void> {
  const lista = nowe.filter((s) => KATEGORIE_SPRAW.includes(s.kategoria) && s.status !== 'pominieta')
  if (!lista.length) return
  const { rok } = dzisWarszawa(new Date(teraz))
  try {
    const od = await nadajNumery(rok, lista.length)
    lista.forEach((s, i) => {
      s.numer = `${prefiks}-${rok}-${String(od + i).padStart(4, '0')}`
    })
  } catch (e) {
    console.error('[skrzynka] numery spraw:', e)
  }
}

const OPIS_TRESCI: Record<TrescZwrotki, string> = { student: 'dla studenta', uczelnia: 'dla uczelni', promocja: 'na prośbę o promocję', ogolna: 'ogólna' }
const OPIS_JEZYKA = { pl: 'po polsku', en: 'po angielsku', oba: 'w dwóch językach' }

/**
 * Zwrotki do nowych spraw. Rezerwacja w bazie idzie przed wysyłką: w razie
 * awarii ktoś nie dostanie potwierdzenia, ale nikt nie dostanie go dwa razy.
 */
export async function wyslijZwrotki(
  g: Gmail,
  nowe: { sprawa: Sprawa; watek: WatekZGmaila }[],
  u: UstawieniaSkrzynki,
  k: { nasz: string; teraz: number },
): Promise<void> {
  const dzialania: Dzialanie[] = []
  const tryb = trybDzialania(u.przelaczniki, 'autozwrotka')
  for (const { sprawa, watek } of nowe) {
    const o = ocenZwrotke(watek, sprawa, u.zwrotka, { nasz: k.nasz, prefiksy: u.klasyfikacja.prefiksyFormularza, teraz: k.teraz })
    if (!o.wyslij) continue
    const wpis = (wynik: Dzialanie['wynik'], powod: string) =>
      dzialania.push({
        kiedy: k.teraz,
        watek: sprawa.id,
        rodzaj: 'autozwrotka',
        szczegoly: `zwrotka ${OPIS_TRESCI[o.wariant]} ${OPIS_JEZYKA[o.jezyk]} do ${o.do}`,
        powod,
        wynik,
      })
    const powod = `nowa sprawa: ${sprawa.kategoria}`
    if (tryb === 'probnie') {
      wpis('probnie', powod)
      continue
    }
    if (!czyGotowa(u.zwrotka)) {
      wpis('blad', 'treść niezatwierdzona albo brak linku do informacji o danych')
      continue
    }
    try {
      const miejsce = await zarezerwujZwrotke(o.do, k.teraz, u.zwrotka.limitDzienny)
      if (miejsce === 'niedawno') continue
      if (miejsce === 'limit') {
        wpis('blad', `dzienny limit ${u.zwrotka.limitDzienny} zwrotek wyczerpany`)
        await zapiszStan({ limitZwrotek: k.teraz })
        continue
      }
      const odp = przygotujOdpowiedz(await g.watekDoOdpowiedzi(sprawa.id), k.nasz)
      if (!odp) continue
      const { tekst, html } = trescZwrotki(u.zwrotka, { ...o, numer: sprawa.numer ?? null, stopka: u.stopka, stopkaHtml: u.stopkaHtml })
      await g.wyslij(
        zbudujMail({ od: k.nasz, nazwaOd: NADAWCA, ...odp, do: o.do, tekst, html, stopka: '', automat: true, pliki: [] }),
        sprawa.id,
      )
      wpis('wykonano', powod)
    } catch (e) {
      console.error('[skrzynka] zwrotka, wątek', sprawa.id, e)
      wpis('blad', 'Gmail nie przyjął wysyłki')
    }
  }
  if (dzialania.length) await zapiszDzialania(dzialania)
}
