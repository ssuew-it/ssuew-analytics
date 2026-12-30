import { BladAsystenta, type OdpowiedzGemini, type PytanieDoModelu } from './gemini'
import { nieznaneLiczby } from './liczby'
import { zapytajModel } from './model'

/** Wszystkie teksty z odpowiedzi, niezależnie od jej kształtu. */
function teksty(x: unknown): string {
  if (typeof x === 'string') return x
  if (x && typeof x === 'object') return Object.values(x).map(teksty).join('\n')
  return ''
}

/**
 * Pytanie do modelu z kontrolą liczb: gdy w odpowiedzi jest liczba spoza danych,
 * model dostaje ją raz do poprawy. Co zostanie, wraca w `niepewne` - lepsza
 * odpowiedź z ostrzeżeniem niż żadna.
 */
export async function zapytajZeSprawdzeniem(o: PytanieDoModelu): Promise<OdpowiedzGemini & { niepewne: string[] }> {
  const zrodla = [o.instrukcja, ...o.wiadomosci.filter((w) => w.rola === 'user').map((w) => w.tekst)]
  const sprawdz = (tekst: string): string[] => {
    try {
      return nieznaneLiczby(teksty(JSON.parse(tekst)), zrodla)
    } catch {
      throw new BladAsystenta('format', 'Odpowiedź nie jest JSON-em')
    }
  }
  const pierwsza = await zapytajModel(o)
  const niepewne = sprawdz(pierwsza.tekst)
  if (!niepewne.length) return { ...pierwsza, niepewne }
  try {
    const poprawiona = await zapytajModel({
      ...o,
      wiadomosci: [
        ...o.wiadomosci,
        { rola: 'model', tekst: pierwsza.tekst },
        {
          rola: 'user',
          tekst: `Tych liczb albo dat nie ma w danych: ${niepewne.join('; ')}. Popraw odpowiedź: użyj wartości z danych albo pomiń to zdanie. Własny wynik rachunku zostaw tylko wtedy, gdy o niego proszono, i pokaż działanie. Zwróć całą odpowiedź w tym samym formacie, bez wzmianki o poprawce.`,
        },
      ],
    })
    const zostalo = sprawdz(poprawiona.tekst)
    if (zostalo.length <= niepewne.length) return { ...poprawiona, niepewne: zostalo }
  } catch (e) {
    console.error('[asystent] poprawka liczb:', e)
  }
  return { ...pierwsza, niepewne }
}
