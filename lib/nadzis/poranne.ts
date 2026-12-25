import { czytajOdprawe, odswiezOdpraweWTle, pobierzObrazSkrzynki } from '@/lib/asystent/dane'
import { najblizszeWydarzenia } from '@/lib/asystent/fakty'
import { tresciNotatek } from '@/lib/asystent/pamiecDane'
import type { Odprawa } from '@/lib/asystent/odprawa'
import { dzisWarszawa } from '@/lib/czas'
import { obrazDziennika } from '@/lib/dziennik/obraz'
import { obrazOrbity } from '@/lib/orbita/obraz'
import { biezacySemestr } from '@/lib/planer/semestry'
import { naIso, type Data } from '@/lib/planer/trwanie'
import { wyslijMailSystemowy } from '@/lib/skrzynka/synchronizacja'
import { czytajUstawieniaNaDzis, urzadzenia, zajmijDzien, zwolnijDzien } from './dane'
import type { PozycjaNaDzis } from './lista'
import { wyslijNaTelefony } from './telefon'
import { htmlMaila, tekstMaila, tematMaila, trescPowiadomienia, type DanePoranne } from './tresc'
import { pobierzNaDzis, zapytajModuly, type ObietniceNaDzis } from './zrodla'

const MAKS_WYDARZEN = 5

export type WynikPoranny =
  /** Mail wyłączony i żadnego urządzenia - nie ma dokąd wysłać. */
  | { stan: 'wylaczone' }
  | { stan: 'juz-wyslane' }
  /** Nic nie czeka - nie przeszkadzamy. */
  | { stan: 'cisza' }
  | { stan: 'wyslane'; spraw: number; mail: boolean; telefony: number }
  | { stan: 'blad' }

const naTekst = (d: Data) => `${String(d.dzien).padStart(2, '0')}.${String(d.miesiac).padStart(2, '0')}.${d.rok}`

/** Dzisiejsza odprawa Gemini - świeża, jeśli zdąży przed `doChwili`; bez niej mail idzie z samą listą. */
async function odprawaNaDzis(teraz: Date, o: ObietniceNaDzis, doChwili: number): Promise<Odprawa | null> {
  const dzis = dzisWarszawa(teraz)
  const semestr = biezacySemestr(teraz)
  const zapisana = czytajOdprawe().catch(() => null)
  const nowa = odswiezOdpraweWTle({
    arkusz: o.arkusz, planer: o.planer, zapisana, notatki: tresciNotatek().catch(() => []),
    strony: o.strony.then((w) => w ?? []),
    skrzynka: () => pobierzObrazSkrzynki(teraz.getTime(), o.liczniki),
    dziennik: o.ksiega.then((k) => (k ? obrazDziennika(k, dzis) : null)),
    orbita: o.zadania.then((z) => (z ? obrazOrbity(z, dzis) : null)),
    semestr: { id: semestr.id, nazwa: semestr.nazwa }, teraz,
  })
  let budzik: ReturnType<typeof setTimeout> | undefined
  await Promise.race([nowa, new Promise((r) => { budzik = setTimeout(r, Math.max(0, doChwili - Date.now())) })])
  clearTimeout(budzik)
  const z = await czytajOdprawe().catch(() => null)
  return z?.dzien === naTekst(dzis) ? z.odprawa : null
}

async function danePoranne(teraz: Date, o: ObietniceNaDzis, pozycje: PozycjaNaDzis[], doChwili: number): Promise<DanePoranne> {
  const dzis = dzisWarszawa(teraz)
  const [odprawa, planer] = await Promise.all([odprawaNaDzis(teraz, o, doChwili), o.planer])
  return {
    dzis,
    adres: (process.env.SKRZYNKA_ADRES ?? '').replace(/\/+$/, ''),
    pozycje,
    wydarzenia: najblizszeWydarzenia(planer.wydarzenia, dzis, MAKS_WYDARZEN).filter((w) => w.kiedy.startsWith('dziś') || w.kiedy === 'trwa'),
    odprawa,
  }
}

async function wyslijMail(adres: string, d: DanePoranne): Promise<void> {
  await wyslijMailSystemowy({ do: adres, temat: tematMaila(d), tekst: tekstMaila(d), html: htmlMaila(d) })
}

/** Codzienny mail i powiadomienie na telefon. Awaria jednego kanału nie zatrzymuje drugiego. */
export async function porannePowiadomienia(teraz: Date, doChwili: number): Promise<WynikPoranny> {
  const [ust, lista] = await Promise.all([czytajUstawieniaNaDzis(), urzadzenia()])
  const mailem = ust.mail && !!ust.adres
  if (!mailem && !lista.length) return { stan: 'wylaczone' }
  if (!(await zajmijDzien(naIso(dzisWarszawa(teraz))))) return { stan: 'juz-wyslane' }
  try {
    const o = zapytajModuly(teraz)
    const pozycje = await pobierzNaDzis(teraz, o)
    if (!pozycje.length) return { stan: 'cisza' }
    const [mail, telefony] = await Promise.all([
      mailem
        ? danePoranne(teraz, o, pozycje, doChwili).then((d) => wyslijMail(ust.adres, d)).then(() => true, (e) => {
            console.error('[na dziś] mail:', e)
            return false
          })
        : false,
      wyslijNaTelefony(trescPowiadomienia(pozycje)).then((w) => w.wyslane, (e) => {
        console.error('[na dziś] telefony:', e)
        return 0
      }),
    ])
    if (!mail && !telefony) {
      await zwolnijDzien()
      return { stan: 'blad' }
    }
    return { stan: 'wyslane', spraw: pozycje.length, mail, telefony }
  } catch (e) {
    await zwolnijDzien().catch(() => {})
    throw e
  }
}

const PRZYKLAD: PozycjaNaDzis = { id: 'proba', obszar: 'system', pilnosc: 'dzis', tytul: 'To jest wiadomość próbna', szczegol: 'nic teraz nie czeka', link: '/' }

/** „Wyślij próbę” z ustawień: prawdziwa lista, a gdy pusta - przykład. */
export async function probaPowiadomienia(kanal: 'mail' | 'telefon', teraz: Date, doChwili: number): Promise<boolean> {
  const o = zapytajModuly(teraz)
  const lista = await pobierzNaDzis(teraz, o)
  const pozycje = lista.length ? lista : [PRZYKLAD]
  if (kanal === 'telefon') return (await wyslijNaTelefony(trescPowiadomienia(pozycje))).wyslane > 0
  const { adres } = await czytajUstawieniaNaDzis()
  if (!adres) return false
  await wyslijMail(adres, await danePoranne(teraz, o, pozycje, doChwili))
  return true
}
