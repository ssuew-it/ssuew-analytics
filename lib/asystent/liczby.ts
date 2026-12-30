/**
 * Sprawdza, czy liczby z odpowiedzi modelu są w danych, które dostał. Model
 * potrafi podać zmyślony procent równie pewnie jak prawdziwy, a z tych liczb
 * korzysta się potem na zebraniach.
 */
const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia']
/** Drobne liczebniki („3 sprawy”) model liczy z list sam - ostrzeganie o nich tylko uczyłoby ignorować ostrzeżenia. */
const NAJMNIEJSZA_SPRAWDZANA = 13

/** J'26, W'22, JWK26 - nazwy, nie liczby. */
const NAZWY = /\p{L}+['’]?\d+\p{L}*/gu
const ISO = /\b\d{4}-(\d{2})-(\d{2})\b/g
const SLOWNA = new RegExp(`\\b(\\d{1,2})(?:\\s*-\\s*(\\d{1,2}))?\\s+(${MIESIACE.join('|')})`, 'giu')
const ZAKRES = /(?<![\d.])(\d{1,2})\s*-\s*(?=\d{1,2}\.(\d{2})(?!\d))/g
const KROPKOWA = /\b(\d{1,2})\.(\d{2})(?:\.\d{4})?(?!\d)/g
const GODZINA = /\b\d{1,2}:\d{2}\b/g
const LICZBA = /\d{1,3}(?:[ \u00a0]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g

const klucz = (dzien: string | number, miesiac: string | number) => `${Number(dzien)}.${Number(miesiac)}`
const naLiczbe = (t: string) => Number(t.replace(/[ \u00a0]/g, '').replace(',', '.'))

interface Zapis { tekst: string; wartosc: number; procent: boolean }
interface Rozbior { daty: { tekst: string; klucz: string }[]; godziny: string[]; liczby: Zapis[] }

function rozbierz(tekst: string): Rozbior {
  const daty: Rozbior['daty'] = []
  const godziny: string[] = []
  const reszta = tekst
    .replace(NAZWY, ' ')
    .replace(ISO, (t, m, d) => (daty.push({ tekst: t, klucz: klucz(d, m) }), ' '))
    .replace(SLOWNA, (t, od, doDnia, nazwa) => {
      const m = MIESIACE.indexOf(nazwa.toLowerCase()) + 1
      for (const d of [od, doDnia]) if (d) daty.push({ tekst: t, klucz: klucz(d, m) })
      return ' '
    })
    .replace(ZAKRES, (t, d, m) => (daty.push({ tekst: t.trim(), klucz: klucz(d, m) }), ' '))
    .replace(KROPKOWA, (t, d, m) => {
      if (Number(d) < 1 || Number(d) > 31 || Number(m) < 1 || Number(m) > 12) return t
      daty.push({ tekst: t, klucz: klucz(d, m) })
      return ' '
    })
    .replace(GODZINA, (t) => (godziny.push(t), ' '))
  const liczby = [...reszta.matchAll(LICZBA)].map((x) => {
    const procent = /^\s*%/.test(reszta.slice(x.index + x[0].length))
    return { tekst: x[0] + (procent ? '%' : ''), wartosc: naLiczbe(x[0]), procent }
  })
  return { daty, godziny, liczby }
}

/** Liczby, daty i godziny z `tekst`, których nie ma w żadnym ze źródeł. */
export function nieznaneLiczby(tekst: string, zrodla: string[]): string[] {
  const z = rozbierz(zrodla.join('\n'))
  const daty = new Set(z.daty.map((d) => d.klucz))
  const godziny = new Set(z.godziny)
  // JSON zapisuje ułamki z kropką, więc „3.12” ze źródła bywa i datą, i liczbą.
  const znane = [...z.liczby.map((l) => l.wartosc), ...z.daty.map((d) => Number(d.tekst))].filter(Number.isFinite)
  const jest = (wartosc: number, miejsca: number) => znane.some((v) => Math.abs(Number(v.toFixed(miejsca)) - wartosc) < 1e-9)

  const o = rozbierz(tekst)
  const nieznane = [
    ...o.daty.filter((d) => !daty.has(d.klucz) && !jest(Number(d.tekst), 2)).map((d) => d.tekst),
    ...o.godziny.filter((g) => !godziny.has(g)),
    ...o.liczby
      .filter(({ tekst: t, wartosc, procent }) => {
        const calkowita = Number.isInteger(wartosc)
        if (calkowita && !procent && (wartosc < NAJMNIEJSZA_SPRAWDZANA || (wartosc >= 2000 && wartosc < 2100))) return false
        return !jest(wartosc, t.match(/[.,](\d+)/)?.[1].length ?? 0)
      })
      .map((l) => l.tekst),
  ]
  return [...new Set(nieznane)]
}
