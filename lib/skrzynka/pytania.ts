import { bezOgonkow } from '@/lib/tekst'
import type { Sprawa } from './typy'

/**
 * Zamknięta lista tematów. Na ekran trafiają tylko te nazwy, nigdy słowa
 * z maili - w temacie bywa nazwisko albo numer albumu.
 */
const TEMATY: [string, RegExp][] = [
  ['Stypendia i zapomogi', /\b(stypend|zapomog|socjaln)/],
  ['Akademiki', /\b(akademik|zakwaterow|kwaterow|dom\w* studenck)/],
  ['Egzaminy i sesja', /\b(egzamin|kolokwi|zaliczen|poprawk|sesj[aięe]\b(?! operac))/],
  ['Warunki, powtarzanie i skreślenia', /\b(warunek|warunk(u|i|ow)\b|warunkow|powtarza|skresl|wznowien)/],
  ['Zapisy, plan i USOS', /\b(usos|plan\w* zajec|zapis\w* na|lektorat|grup\w* (dziekansk|zajec))/],
  ['Legitymacje i zaświadczenia', /\b(legitymac|mlegitym|zaswiadcz)/],
  ['Opłaty', /\b(oplat|czesne|platnosc)/],
  ['Praktyki i staże', /\b(praktyk|staz)/],
  ['Erasmus i wymiany', /\b(erasmus|wymian|exchange)/],
  ['Dyplom i obrona', /\b(dyplom|obron|promotor|licencjat|magister)/],
  ['Dołączenie do Samorządu', /\b(rekrutac|dolacz|wolontar)/],
  ['Wydarzenia i bilety', /\b(juwenal|gala|gali|adapcia|adaptac|bilet|koncert|imprez)/],
  ['Skargi i prawa studenta', /\b(skarg|praw\w* student|rzecznik|mobbing|dyskrymin)/],
  ['Koła i organizacje', /\b(kol[oa] nauk|organizacj\w* student)/],
]

/** Tyle różnych osób musi zapytać, żeby po temacie nie dało się nikogo rozpoznać. */
const OD_ILU_OSOB = 3

export interface Pytania {
  tematy: { temat: string; maile: number; google: number }[]
  /** Wszystkie maile od studentów w okresie. */
  maile: number
  /** Maile, których nie widać w `tematy`. */
  pozaLista: number
}

/** Co wraca w mailach od studentów i w wyszukiwaniach. Mail o dwóch sprawach liczy się w obu. */
export function oCoPytaja(
  sprawy: Pick<Sprawa, 'id' | 'temat' | 'kontakt' | 'kategoria'>[],
  frazy: { tekst: string; wyswietlenia: number }[],
): Pytania {
  const maile = sprawy.filter((s) => s.kategoria === 'studenci').map((s) => ({ kto: s.kontakt ?? s.id, id: s.id, temat: bezOgonkow(s.temat) }))
  const zapytania = frazy.map((f) => ({ ...f, tekst: bezOgonkow(f.tekst) }))
  const pokazane = new Set<string>()
  const tematy = TEMATY.flatMap(([temat, wzor]) => {
    const tu = maile.filter((m) => wzor.test(m.temat))
    const widac = new Set(tu.map((m) => m.kto)).size >= OD_ILU_OSOB
    if (widac) tu.forEach((m) => pokazane.add(m.id))
    const google = zapytania.reduce((s, f) => s + (wzor.test(f.tekst) ? f.wyswietlenia : 0), 0)
    return widac || google ? [{ temat, maile: widac ? tu.length : 0, google }] : []
  }).sort((a, b) => b.maile - a.maile || b.google - a.google)
  return { tematy, maile: maile.length, pozaLista: maile.length - pokazane.size }
}
